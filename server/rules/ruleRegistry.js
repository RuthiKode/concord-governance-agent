const rules = [];

function registerRule({ id, toolName, priority = 0, check }) {
  rules.push({ id, toolName, priority, check });
  rules.sort((a, b) => b.priority - a.priority);
}

async function runConflictCheck(toolName, params, state) {
  const applicable = rules.filter(r => r.toolName === toolName || r.toolName === '*');
  for (const rule of applicable) {
    const result = await rule.check(params, state);
    if (result?.has_conflict) return result;
  }
  return null;
}

function listRules() {
  return rules.map(r => ({ id: r.id, toolName: r.toolName, priority: r.priority }));
}

module.exports = { registerRule, runConflictCheck, listRules };
