require('dotenv').config();
const { runAgentLoop } = require('../server/anthropic');

async function main() {
  console.log('BASE_URL:', process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com');
  console.log('API_KEY set?', !!process.env.ANTHROPIC_API_KEY);

  const result = await runAgentLoop(
    'What is the current status of all clusters?',
    [],
    (uri, data) => console.log(`[resource read] ${uri}:`, JSON.stringify(data).slice(0, 80) + '...')
  );

  console.log('\nResult type:', result.type);
  if (result.type === 'text') {
    console.log('Text response:', result.text);
  } else if (result.type === 'high_risk_tool') {
    console.log('High-risk tool proposed:', result.toolName, result.params);
  }
}

main().catch(err => { console.error(err.message); process.exit(1); });
