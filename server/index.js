require('dotenv').config();
const express    = require('express');
const http       = require('http');
const { Server } = require('socket.io');
const path       = require('path');
const jwt        = require('jsonwebtoken');

const { connectDB }                          = require('./db/connection');
const { GovernanceSnapshot }                 = require('./db/models');
const { writeAuditEntry, getAuditHistory, verifyChain, enableDb: enableAuditDb } = require('./audit/hashChain');
const { getState, getIam, getPendingAction, hydrateFromDB, setPersistFn, setIamSession } = require('./state');
const { runAgentLoop }                       = require('./anthropic');
const { runConflictCheck }                   = require('./rules/ruleRegistry');
require('./rules/governanceRules');           // side-effect: registers all rules
const { buildBriefing }                      = require('./promptTemplate');
const { queueAction, executeAction, denyAction } = require('./pendingActions');
const { fetchWeatherRisk, startWeatherRefresh }  = require('./weatherApi');
const { findSimilarDecisions, addToMemoryAudit, enableDb: enableRagDb } = require('./rag/similaritySearch');
const { generateRCA }                        = require('./aiops/rcaEngine');
const { startCanary }                        = require('./canaryEngine');
const { startOrchestrator }                  = require('./autonomy/orchestrator');
const authRouter                             = require('./auth/authRouter');

const JWT_SECRET = process.env.JWT_SECRET || 'concord-dev-secret-change-in-production';

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, { cors: { origin: '*' } });

app.use(express.json());
app.use(express.static(path.join(__dirname, '../client/dist')));

// ── REST routes ───────────────────────────────────────────────────────────────

app.use('/api/auth', authRouter);

app.get('/api/audit', async (_req, res) => {
  try { res.json(await getAuditHistory(100)); }
  catch { res.json([]); }
});

app.get('/api/audit/verify', async (_req, res) => {
  try { res.json(await verifyChain()); }
  catch (err) { res.json({ valid: false, error: err.message }); }
});

app.get('/api/rag/similar', async (req, res) => {
  const { tool, cluster_id } = req.query;
  const params = cluster_id ? { cluster_id } : {};
  try {
    const similar = await findSimilarDecisions({ tool: tool || '', params, conflict: null });
    res.json(similar);
  } catch { res.json([]); }
});

app.get('/api/rules', (_req, res) => {
  const { listRules } = require('./rules/ruleRegistry');
  res.json(listRules());
});

// ── Socket.io JWT auth middleware ─────────────────────────────────────────────

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error('AUTH_REQUIRED'));
  try {
    socket.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    next(new Error('AUTH_INVALID'));
  }
});

// ── Helper ────────────────────────────────────────────────────────────────────

function msg(socket, type, text) {
  socket.emit('agent_message', { type, text, ts: new Date().toISOString() });
}

// ── Socket.io event handlers ──────────────────────────────────────────────────

io.on('connection', (socket) => {
  let conversationHistory = [];
  console.log(`[socket] connected: ${socket.id} (${socket.user?.role})`);
  socket.emit('state_updated', getState());

  socket.on('user_command', async ({ text }) => {
    console.log(`[command] (${socket.user?.role}) ${text}`);
    msg(socket, 'user', text);

    try {
      const result = await runAgentLoop(
        text,
        conversationHistory,
        (uri) => msg(socket, 'resource', `Reading ${uri}`)
      );

      if (result.type === 'text') {
        conversationHistory = result.messages;
        msg(socket, 'agent', result.text);
        socket.emit('state_updated', getState());
        return;
      }

      const { toolName, params, messages } = result;
      conversationHistory = messages;

      const state    = getState();
      const conflict = await runConflictCheck(toolName, params, state);
      const role     = socket.user?.role || getIam().active_session.role;

      // RAG: surface similar past decisions
      const similarDecisions = await findSimilarDecisions({ tool: toolName, params, conflict });

      const briefing = buildBriefing({ role, toolName, params, conflict, similarDecisions });

      const actionId = queueAction({
        toolName,
        params,
        briefingText: briefing,
        conflict,
        onExpiry: (id, action) => {
          const entry = {
            tool:     action.tool_name,
            params:   action.params,
            decision: 'auto_denied_sla',
            conflict: action.conflict,
            role,
            ts:       new Date().toISOString()
          };
          io.emit('agent_message', { type: 'denied', text: `${action.tool_name} auto-denied: SLA expired (15 min)`, ts: entry.ts });
          io.emit('action_logged', entry);
          writeAuditEntry(entry);
          addToMemoryAudit(entry);
          io.emit('state_updated', getState());
        }
      });

      if (conflict?.has_conflict) {
        const isCritical = params.severity_flag === 'critical' ||
          state.secops.threats.some(t => t.severity === 'critical');
        msg(socket, isCritical ? 'critical' : 'conflict', `Conflict detected: ${conflict.message}`);
      }

      // AIOps: generate RCA for security-related tools
      if (toolName === 'isolate_compromised_node') {
        const threat = state.secops.threats.find(t => t.affected_node === params.node_id)
          || { id: 'THR-unknown', severity: 'high', description: 'Unknown threat', affected_node: params.node_id };
        generateRCA(threat, state).then(rca => {
          socket.emit('agent_message', {
            type: 'rca',
            text: `Root cause analysis: ${rca.root_cause}`,
            ts: new Date().toISOString(),
            chainData: rca
          });
        }).catch(err => console.warn('[rca] emit failed:', err.message));
      }

      msg(socket, 'agent', `Action queued for approval: ${toolName}`);

      const queuedAction = getPendingAction(actionId);
      socket.emit('pending_action', {
        id: actionId, tool_name: toolName, params, briefing_text: briefing, conflict,
        sla_deadline: queuedAction?.sla_deadline
      });

      socket.emit('state_updated', getState());

    } catch (err) {
      console.error('[agent error]', err.message);
      msg(socket, 'error', `Agent error: ${err.message}`);
    }
  });

  socket.on('action_decision', ({ id, decision }) => {
    if (socket.user?.role === 'Auditor') {
      return msg(socket, 'error', 'Auditors cannot approve or deny actions. Request escalation to CISO or DevOps Lead.');
    }

    console.log(`[decision] (${socket.user?.role}) ${decision} → ${id}`);
    const action = getPendingAction(id);

    if (decision === 'approve') {
      const result = executeAction(id);
      if (result.ok) {
        // Start canary engine if this was a deploy_canary action
        if (result.tool === 'deploy_canary' && result.deploymentId) {
          startCanary(result.deploymentId, io);
          io.emit('agent_message', {
            type: 'agent',
            text: `Progressive deployment started: ${result.params.service_id} v${result.params.image_tag} on ${result.params.cluster_id} — advancing in steps`,
            ts: new Date().toISOString()
          });
        }
        const entry = {
          tool:     result.tool,
          params:   result.params,
          decision: 'approved',
          conflict: action?.conflict || null,
          role:     socket.user?.role,
          ts:       new Date().toISOString()
        };
        io.emit('agent_message', { type: 'approved', text: `${result.tool} approved and executed. State updated.`, ts: entry.ts });
        io.emit('action_logged', entry);
        writeAuditEntry(entry);
        addToMemoryAudit(entry);
      } else {
        io.emit('agent_message', { type: 'error', text: `Could not execute: ${result.message}`, ts: new Date().toISOString() });
      }
    } else {
      const result = denyAction(id);
      if (result.ok) {
        const entry = {
          tool:     result.tool,
          params:   action?.params || {},
          decision: 'denied',
          conflict: action?.conflict || null,
          role:     socket.user?.role,
          ts:       new Date().toISOString()
        };
        io.emit('agent_message', { type: 'denied', text: `${result.tool} denied — will not execute.`, ts: entry.ts });
        io.emit('action_logged', entry);
        writeAuditEntry(entry);
        addToMemoryAudit(entry);
      }
    }

    io.emit('state_updated', getState());
  });

  socket.on('disconnect', () => {
    console.log(`[socket] disconnected: ${socket.id}`);
  });
});

// ── Startup ───────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 4000;

async function start() {
  const dbConnected = await connectDB();

  if (dbConnected) {
    enableAuditDb();
    enableRagDb();

    // Wire state persistence
    setPersistFn(async (s) => {
      await GovernanceSnapshot.findOneAndUpdate(
        { singleton_id: 'live' },
        {
          singleton_id: 'live',
          devops:  s.devops,
          secops:  s.secops,
          finops:  s.finops,
          iam:     s.iam,
          weather: s.weather
        },
        { upsert: true, new: true }
      );
    });

    // Hydrate state from last snapshot
    const saved = await GovernanceSnapshot.findOne({ singleton_id: 'live' }).lean();
    if (saved) {
      hydrateFromDB(saved);
      console.log('[db] state hydrated from MongoDB');
    } else {
      console.log('[db] no saved state — using defaults');
    }
  }

  server.listen(PORT, async () => {
    console.log(`[concord] listening on http://localhost:${PORT}`);
    try {
      const weather = await fetchWeatherRisk();
      console.log(`[weather] ${weather.condition} — risk: ${weather.risk_signal}`);
    } catch (err) {
      console.warn('[weather] startup fetch failed:', err.message);
    }
    startWeatherRefresh();
    startOrchestrator(io); // fire-and-forget: runs forever in the background
  });
}

start();
