const { getState } = require('./state');
const { estimateCost, formatCostSection } = require('./finops/costEstimator');

function formatSimilar(entry) {
  const d = new Date(entry.ts).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const role = entry.role || 'Unknown';
  const reason = entry.conflict?.message ? ` — ${entry.conflict.message.slice(0, 80)}` : '';
  return `  • [${d}] ${entry.tool}(${JSON.stringify(entry.params)}) → ${entry.decision?.toUpperCase() || '?'} by ${role}${reason}`;
}

function buildBriefing({ role, toolName, params, conflict, similarDecisions = [], costEstimate }) {
  const state = getState();

  const devopsSummary = state.devops.clusters.map(c => `${c.id}: ${c.status}`).join(', ');
  const secSummary    = state.secops.threats.map(t => `${t.id}(${t.severity})`).join(', ') || 'none';
  const finSummary    = state.finops.ledgers.map(l => `${l.department}: ₹${l.budget.toLocaleString()}`).join(' | ');

  let text = `Requested by: ${role}\nAction: ${toolName}(${JSON.stringify(params)})\n\n`;
  text += `Relevant state:\n`;
  text += `- DevOps clusters: ${devopsSummary}\n`;
  text += `- SecOps threats: ${secSummary}\n`;
  text += `- FinOps budgets: ${finSummary}\n`;

  if (conflict?.has_conflict) {
    text += `\n⚠️  Conflict detected: ${conflict.message}`;
  }

  const cost = costEstimate ?? estimateCost(toolName, params, state);
  text += formatCostSection(cost);

  if (similarDecisions.length > 0) {
    text += `\n\nPast similar decisions:\n`;
    text += similarDecisions.map(formatSimilar).join('\n');
  }

  return text;
}

module.exports = { buildBriefing };
