const { TOOL_DEFINITIONS, isHighRisk } = require('./tools');
const { readResource } = require('./resources');

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL   = process.env.GROQ_MODEL || 'meta-llama/llama-4-scout-17b-16e-instruct';
const GROQ_BASE    = 'https://api.groq.com/openai/v1';

const SYSTEM_PROMPT = `You are Concord, a cross-departmental governance agent for an enterprise.
You have access to three independent data domains: DevOps, SecOps, and FinOps.

Rules you must always follow:
1. Before proposing any high-risk tool call, first read iam://directory/active-session.json to confirm the requester's role.
2. Before proposing any high-risk tool call, read ALL THREE domain resources (devops, secops, finops), even if the command only seems to reference one domain. Cross-domain context is mandatory, not optional.
3. Do not fabricate data. Only reference values you have read from the resources.
4. Be concise. You are producing structured briefings, not conversational essays.`;

// Convert Anthropic-style tool definitions to OpenAI/Groq format
const GROQ_TOOLS = TOOL_DEFINITIONS.map(t => ({
  type: 'function',
  function: {
    name: t.name,
    description: t.description,
    parameters: t.input_schema
  }
}));

async function callGroq(messages) {
  if (!GROQ_API_KEY) throw new Error('GROQ_API_KEY is not set. Add it to .env');

  const res = await fetch(`${GROQ_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${GROQ_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      max_tokens: 2048,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        ...messages
      ],
      tools: GROQ_TOOLS,
      tool_choice: 'auto'
    })
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Groq API error ${res.status}: ${body}`);
  }
  return res.json();
}

// Returns:
//   { type: 'high_risk_tool', toolName, params, messages }
//   { type: 'text', text, messages }
async function runAgentLoop(userMessage, conversationHistory, onResourceRead) {
  const messages = [
    ...conversationHistory,
    { role: 'user', content: userMessage }
  ];

  const MAX_ITERATIONS = 10;
  let iterations = 0;

  while (iterations++ < MAX_ITERATIONS) {
    const response = await callGroq(messages);
    const choice   = response.choices[0];
    const message  = choice.message;

    messages.push({
      role: 'assistant',
      content: message.content || null,
      ...(message.tool_calls ? { tool_calls: message.tool_calls } : {})
    });

    if (choice.finish_reason === 'stop') {
      return { type: 'text', text: message.content || '', messages };
    }

    if (choice.finish_reason === 'tool_calls') {
      const toolResults = [];

      for (const tc of message.tool_calls) {
        const name   = tc.function.name;
        const input  = JSON.parse(tc.function.arguments);
        const callId = tc.id;

        if (name === 'read_resource') {
          const data = readResource(input.uri);
          if (onResourceRead) onResourceRead(input.uri, data);
          toolResults.push({
            role: 'tool',
            tool_call_id: callId,
            content: JSON.stringify(data)
          });
        } else if (isHighRisk(name)) {
          // High-risk tool — surface to index.js for human approval
          return { type: 'high_risk_tool', toolName: name, params: input, toolUseId: callId, messages };
        } else {
          // Unknown tool — log and return an error result to the model
          console.warn('[agent] Unknown tool called by model:', name);
          toolResults.push({
            role: 'tool',
            tool_call_id: callId,
            content: JSON.stringify({ error: `Unknown tool: ${name}` })
          });
        }
      }

      messages.push(...toolResults);
    }
  }

  return { type: 'text', text: 'Agent loop iteration limit reached.', messages };
}

module.exports = { runAgentLoop };
