const { getState, updateDeployment, removeDeployment } = require('./state');

const TRAFFIC_STEPS = [10, 25, 50, 75, 100];
const STEP_INTERVAL = 8000; // 8 seconds per step
const activeTimers = new Map();

function simulateMetrics() {
  // Mostly healthy; ~10% chance of spike that could trigger rollback
  const spike = Math.random() < 0.10;
  return {
    error_rate:   spike ? 2.5 + Math.random() * 3 : Math.random() * 1.0,
    latency_p99:  spike ? 850 + Math.random() * 300 : 150 + Math.random() * 350
  };
}

function startCanary(deploymentId, io) {
  let stepIndex = 0;

  const tick = () => {
    const state = getState();
    const dep = state.devops.deployments?.find(d => d.id === deploymentId);
    if (!dep || dep.status !== 'active') {
      activeTimers.delete(deploymentId);
      return;
    }

    const metrics = simulateMetrics();
    const shouldRollback = metrics.error_rate > 2.0 || metrics.latency_p99 > 800;

    if (shouldRollback) {
      updateDeployment(deploymentId, { status: 'rolled_back', traffic_pct: 0, metrics });
      activeTimers.delete(deploymentId);
      io.emit('agent_message', {
        type: 'rollback',
        text: `Auto-rollback: ${dep.service_id} — error_rate=${metrics.error_rate.toFixed(2)}% / latency_p99=${metrics.latency_p99.toFixed(0)}ms exceeded thresholds`,
        ts: new Date().toISOString()
      });
      io.emit('state_updated', getState());
      setTimeout(() => { removeDeployment(deploymentId); io.emit('state_updated', getState()); }, 12000);
      return;
    }

    const newTrafficPct = TRAFFIC_STEPS[stepIndex] ?? 100;
    stepIndex++;
    const isComplete = stepIndex >= TRAFFIC_STEPS.length;

    updateDeployment(deploymentId, {
      traffic_pct: newTrafficPct,
      metrics,
      phase: `Step ${stepIndex}/${TRAFFIC_STEPS.length}`,
      status: isComplete ? 'complete' : 'active'
    });
    io.emit('state_updated', getState());

    if (isComplete) {
      activeTimers.delete(deploymentId);
      io.emit('agent_message', {
        type: 'promoted',
        text: `Canary promoted: ${dep.service_id} v${dep.image_tag} at 100% — error_rate=${metrics.error_rate.toFixed(2)}% / latency_p99=${metrics.latency_p99.toFixed(0)}ms`,
        ts: new Date().toISOString()
      });
      setTimeout(() => { removeDeployment(deploymentId); io.emit('state_updated', getState()); }, 15000);
    } else {
      const timerId = setTimeout(tick, STEP_INTERVAL);
      activeTimers.set(deploymentId, timerId);
    }
  };

  // Start first step after a brief delay
  const timerId = setTimeout(tick, STEP_INTERVAL);
  activeTimers.set(deploymentId, timerId);
}

function stopCanary(deploymentId) {
  if (activeTimers.has(deploymentId)) {
    clearTimeout(activeTimers.get(deploymentId));
    activeTimers.delete(deploymentId);
  }
}

module.exports = { startCanary, stopCanary };
