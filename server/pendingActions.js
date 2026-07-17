const {
  addPendingAction, removePendingAction, getPendingAction,
  haltCluster, reallocateCapital, prioritizeBranch, isolateNode,
  addDeployment
} = require('./state');

// SLA timer registry — cleared when action is resolved
const slaTimers = new Map();

function queueAction({ toolName, params, briefingText, conflict, onExpiry }) {
  const id = `action-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const sla_deadline = new Date(Date.now() + 15 * 60 * 1000).toISOString(); // 15 minutes

  addPendingAction({
    id,
    tool_name:    toolName,
    params,
    briefing_text: briefingText,
    conflict:     conflict || null,
    sla_deadline,
    timestamp:    new Date().toISOString()
  });

  // Auto-deny when SLA expires
  const timer = setTimeout(() => {
    const action = getPendingAction(id);
    if (action) {
      removePendingAction(id);
      slaTimers.delete(id);
      if (onExpiry) onExpiry(id, action);
    }
  }, 15 * 60 * 1000);

  slaTimers.set(id, timer);
  return id;
}

function clearSlaTimer(id) {
  if (slaTimers.has(id)) {
    clearTimeout(slaTimers.get(id));
    slaTimers.delete(id);
  }
}

function executeAction(id) {
  const action = getPendingAction(id);
  if (!action) return { ok: false, message: `No pending action with id ${id}` };

  clearSlaTimer(id);
  const { tool_name, params } = action;

  switch (tool_name) {
    case 'halt_deployment_pipeline':
      haltCluster(params.cluster_id);
      break;
    case 'reallocate_capital':
      reallocateCapital(params.source_dept, params.target_dept, params.amount);
      break;
    case 'prioritize_engineering_branch':
      prioritizeBranch(params.branch_id, params.urgency_level);
      break;
    case 'isolate_compromised_node':
      isolateNode(params.node_id);
      break;
    case 'deploy_canary': {
      const deploymentId = `dep-${Date.now()}`;
      addDeployment({
        id:          deploymentId,
        service_id:  params.service_id,
        cluster_id:  params.cluster_id,
        image_tag:   params.image_tag,
        strategy:    params.strategy || 'canary',
        traffic_pct: 0,
        phase:       'Starting',
        metrics:     { error_rate: 0, latency_p99: 0 },
        status:      'active',
        started_at:  new Date().toISOString()
      });
      removePendingAction(id);
      return { ok: true, tool: tool_name, params, deploymentId };
    }
    default:
      removePendingAction(id);
      return { ok: false, message: `Unknown tool: ${tool_name}` };
  }

  removePendingAction(id);
  return { ok: true, tool: tool_name, params };
}

function denyAction(id) {
  const action = getPendingAction(id);
  if (!action) return { ok: false, message: `No pending action with id ${id}` };
  clearSlaTimer(id);
  removePendingAction(id);
  return { ok: true, tool: action.tool_name, denied: true };
}

module.exports = { queueAction, executeAction, denyAction };
