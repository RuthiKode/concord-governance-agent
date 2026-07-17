const { getState } = require('./state');

function checkHaltDeploymentConflict(clusterId) {
  const state = getState();
  const contract = state.finops.contracts.find(c => c.cluster_id === clusterId);

  let conflict = null;

  if (contract) {
    conflict = {
      has_conflict: true,
      conflict_type: 'contract_penalty',
      message: `Halting ${clusterId} affects an active order for ${contract.customer}. Contractual penalty for missed deadline: ₹${contract.penalty_clause_inr.toLocaleString()}. Deadline: ${contract.deadline}.`
    };
  }

  // Weather-aware augmentation — not a blocking conflict, adds context
  if (state.weather?.risk_signal === 'elevated') {
    const note = ` ⚠️ Weather risk is ELEVATED in the Chennai DC region (${state.weather.condition || 'severe conditions'}) — physical operational risk is heightened.`;
    if (conflict) {
      conflict.message += note;
      conflict.weather_context = state.weather.condition;
    } else {
      conflict = {
        has_conflict: true,
        conflict_type: 'weather_risk',
        message: `No contract conflict, but${note}`,
        weather_context: state.weather.condition
      };
    }
  }

  return conflict;
}

function checkReallocationConflict(sourceDept, amount) {
  const state = getState();
  const ledger = state.finops.ledgers.find(l => l.department === sourceDept);
  if (!ledger) return null;

  const remaining = ledger.budget - amount;
  if (remaining < ledger.floor) {
    return {
      has_conflict: true,
      conflict_type: 'budget_floor',
      message: `Reallocating ₹${amount.toLocaleString()} from ${sourceDept} would drop their budget to ₹${remaining.toLocaleString()}, below their minimum reserve floor of ₹${ledger.floor.toLocaleString()}.`
    };
  }
  return null;
}

function checkIsolationConflict(nodeId) {
  const state = getState();
  const inThreatRegistry = state.secops.threats.some(t => t.affected_node === nodeId);
  if (inThreatRegistry) return null; // expected isolation — no conflict

  return {
    has_conflict: true,
    conflict_type: 'unknown_isolation_target',
    message: `Node "${nodeId}" does not appear in the current threat registry. Isolating an unknown node may disrupt live traffic unexpectedly — confirm the target is correct.`
  };
}

function checkPrioritizationConflict(branchId, urgencyLevel) {
  if (urgencyLevel !== 'critical') return null;

  const state = getState();
  const engLedger = state.finops.ledgers.find(l => l.department === 'Engineering');
  if (!engLedger) return null;

  const headroom = ((engLedger.budget - engLedger.floor) / engLedger.floor) * 100;
  if (headroom < 20) {
    return {
      has_conflict: true,
      conflict_type: 'compute_budget_low',
      message: `Critical compute priority escalation for branch "${branchId}" may incur burst infrastructure costs. Engineering budget is only ₹${(engLedger.budget - engLedger.floor).toLocaleString()} above floor (${headroom.toFixed(0)}% headroom). Approval will authorize unplanned spend.`
    };
  }
  return null;
}

function runConflictCheck(toolName, params) {
  switch (toolName) {
    case 'halt_deployment_pipeline':
      return checkHaltDeploymentConflict(params.cluster_id);
    case 'reallocate_capital':
      return checkReallocationConflict(params.source_dept, params.amount);
    case 'isolate_compromised_node':
      return checkIsolationConflict(params.node_id);
    case 'prioritize_engineering_branch':
      return checkPrioritizationConflict(params.branch_id, params.urgency_level);
    default:
      return null;
  }
}

module.exports = {
  checkHaltDeploymentConflict, checkReallocationConflict,
  checkIsolationConflict, checkPrioritizationConflict,
  runConflictCheck
};
