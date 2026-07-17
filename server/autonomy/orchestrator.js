const {
  getState, addDeployment, haltCluster, reallocateCapital, isolateNode
} = require('../state');
const { startCanary }        = require('../canaryEngine');
const { runConflictCheck }   = require('../rules/ruleRegistry');
const { generateRCA }        = require('../aiops/rcaEngine');
const { estimateCost, formatCostSection } = require('../finops/costEstimator');
const { writeAuditEntry }    = require('../audit/hashChain');
const { addToMemoryAudit }   = require('../rag/similaritySearch');

const SERVICE_ROTATION = [
  { service_id: 'payments-service',        cluster_id: 'PROD-01',    image_tag: '2.3.1' },
  { service_id: 'checkout-service',        cluster_id: 'PROD-01',    image_tag: '1.5.2' },
  { service_id: 'api-gateway',              cluster_id: 'PROD-02',    image_tag: '1.9.0' },
  { service_id: 'auth-service',             cluster_id: 'PROD-02',    image_tag: '3.0.4' },
  { service_id: 'inventory-service',        cluster_id: 'PROD-03',    image_tag: '1.2.0' },
  { service_id: 'search-service',           cluster_id: 'PROD-03',    image_tag: '2.0.7' },
  { service_id: 'eu-gateway',               cluster_id: 'EU-WEST-01', image_tag: '1.1.3' },
  { service_id: 'gdpr-compliance-service',  cluster_id: 'EU-WEST-01', image_tag: '1.0.9' },
];

const INCIDENT_ROTATION = [
  {
    toolName: 'isolate_compromised_node',
    params: { node_id: 'SEC-NODE-03' },
    label: 'Ransomware indicators on SEC-NODE-03'
  },
  {
    toolName: 'reallocate_capital',
    params: { source_dept: 'Engineering', target_dept: 'Security', amount: 200000, justification: 'Incident response surge capacity' },
    label: 'Budget reallocation for incident response'
  },
  {
    toolName: 'halt_deployment_pipeline',
    params: { cluster_id: 'PROD-01', severity_flag: 'critical' },
    label: 'Critical error rate spike on PROD-01'
  },
  {
    toolName: 'isolate_compromised_node',
    params: { node_id: 'PROD-03' },
    label: 'Anomalous outbound traffic isolated on PROD-03 (Mumbai DC)'
  },
  {
    toolName: 'halt_deployment_pipeline',
    params: { cluster_id: 'EU-WEST-01', severity_flag: 'medium' },
    label: 'GDPR compliance check failure on EU-WEST-01 (Frankfurt DC)'
  },
];

const MUTATORS = {
  halt_deployment_pipeline: (p) => haltCluster(p.cluster_id),
  reallocate_capital:       (p) => reallocateCapital(p.source_dept, p.target_dept, p.amount),
  isolate_compromised_node: (p) => isolateNode(p.node_id)
};

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function emitStage(io, stage, detail = '') {
  io.emit('pipeline_stage', { stage, detail, ts: new Date().toISOString() });
}

function emitMsg(io, type, text) {
  io.emit('agent_message', { type, text, ts: new Date().toISOString() });
}

async function waitForDeploymentSettled(deploymentId, timeoutMs = 90000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const dep = getState().devops.deployments?.find(d => d.id === deploymentId);
    if (!dep || dep.status === 'complete' || dep.status === 'rolled_back') return dep;
    await sleep(2000);
  }
  return null;
}

async function runIncident(io, incident) {
  const state = getState();
  emitStage(io, 'INCIDENT_DETECTED', incident.label);
  emitMsg(io, 'critical', `Incident detected: ${incident.label}`);

  const resolvedConflict = await runConflictCheck(incident.toolName, incident.params, state);

  if (resolvedConflict?.has_conflict) {
    emitMsg(io, 'conflict', `Conflict: ${resolvedConflict.message}`);
  }

  const cost = estimateCost(incident.toolName, incident.params, state);
  if (cost) emitMsg(io, 'agent', formatCostSection(cost).trim());

  if (incident.toolName === 'isolate_compromised_node') {
    emitStage(io, 'RCA', 'Generating root cause analysis…');
    const threat = state.secops.threats.find(t => t.affected_node === incident.params.node_id)
      || { id: 'THR-auto', severity: 'high', description: incident.label, affected_node: incident.params.node_id };
    try {
      const rca = await generateRCA(threat, state);
      io.emit('agent_message', {
        type: 'rca',
        text: `Root cause analysis: ${rca.root_cause}`,
        ts: new Date().toISOString(),
        chainData: rca
      });
    } catch (err) {
      console.warn('[autonomy] RCA generation failed:', err.message);
    }
  }

  // Hard financial guardrail: the autonomous agent can override business-tradeoff
  // conflicts (contract penalties, unknown targets) but never breaches a budget floor.
  const isHardBlocked = resolvedConflict?.conflict_type === 'budget_floor';

  if (isHardBlocked) {
    emitStage(io, 'REMEDIATION', `Auto-denying: ${incident.toolName} would breach budget floor`);
  } else {
    emitStage(io, 'REMEDIATION', `Auto-resolving: ${incident.toolName}`);
    const mutate = MUTATORS[incident.toolName];
    if (mutate) mutate(incident.params);
  }

  const entry = {
    tool:     incident.toolName,
    params:   incident.params,
    decision: isHardBlocked ? 'auto_denied' : 'auto_resolved',
    conflict: resolvedConflict || null,
    role:     'Autonomous Agent',
    ts:       new Date().toISOString()
  };
  await writeAuditEntry(entry);
  addToMemoryAudit(entry);
  io.emit('action_logged', entry);

  if (isHardBlocked) {
    emitMsg(io, 'denied', `${incident.toolName} auto-denied — would breach the ${incident.params.source_dept} budget floor.`);
  } else {
    emitMsg(io, 'approved', `${incident.toolName} auto-resolved by governance agent. State updated.`);
  }
  io.emit('state_updated', getState());
}

async function runCycle(io) {
  const svc = SERVICE_ROTATION[Math.floor(Math.random() * SERVICE_ROTATION.length)];

  emitStage(io, 'COMMIT', `New commit merged: ${svc.service_id} v${svc.image_tag}`);
  emitMsg(io, 'agent', `New commit merged for ${svc.service_id} — preparing build`);
  await sleep(2000);

  emitStage(io, 'BUILD', `CI build passing for ${svc.service_id} v${svc.image_tag}`);
  emitMsg(io, 'agent', `CI build passed — image ${svc.service_id}:${svc.image_tag} ready`);
  await sleep(3000);

  emitStage(io, 'COST_CHECK', 'Estimating deployment cost impact…');
  const cost = estimateCost('deploy_canary', svc, getState());
  if (cost) emitMsg(io, 'agent', formatCostSection(cost).trim());
  await sleep(2000);

  const deploymentId = `dep-${Date.now()}`;
  addDeployment({
    id:          deploymentId,
    service_id:  svc.service_id,
    cluster_id:  svc.cluster_id,
    image_tag:   svc.image_tag,
    strategy:    'canary',
    traffic_pct: 0,
    phase:       'Starting',
    metrics:     { error_rate: 0, latency_p99: 0 },
    status:      'active',
    started_at:  new Date().toISOString()
  });
  emitStage(io, 'CANARY_DEPLOY', `Progressive rollout: ${svc.service_id} v${svc.image_tag} on ${svc.cluster_id}`);
  io.emit('state_updated', getState());
  startCanary(deploymentId, io);

  emitStage(io, 'MONITORING', 'Watching canary metrics and cluster telemetry…');

  // ~35% chance of an incident firing partway through the rollout window
  if (Math.random() < 0.35) {
    await sleep(6000 + Math.random() * 8000);
    const incident = INCIDENT_ROTATION[Math.floor(Math.random() * INCIDENT_ROTATION.length)];
    await runIncident(io, incident);
  }

  await waitForDeploymentSettled(deploymentId);

  emitStage(io, 'RESOLVED', `Cycle complete for ${svc.service_id}`);
  emitMsg(io, 'agent', `Pipeline cycle resolved for ${svc.service_id} — next commit incoming`);
  await sleep(4000);
}

async function startOrchestrator(io) {
  // Runs forever, one cycle at a time
  while (true) {
    try {
      await runCycle(io);
    } catch (err) {
      console.warn('[autonomy] cycle error:', err.message);
      await sleep(5000);
    }
  }
}

module.exports = { startOrchestrator };
