// Tool definitions (schemas only) for the four high-risk tools.
// Execution logic lives in index.js via pendingActions — these tools never
// mutate state directly.

const TOOL_DEFINITIONS = [
  {
    name: "read_resource",
    description: "Read a named MCP resource by URI. Use this to retrieve live state before proposing any action.",
    input_schema: {
      type: "object",
      properties: {
        uri: {
          type: "string",
          enum: [
            "devops://kubernetes/live-clusters.json",
            "secops://network/threat-intel.json",
            "finops://erp/department-ledgers.json",
            "iam://directory/active-session.json",
            "weather://live-risk.json"
          ]
        }
      },
      required: ["uri"]
    }
  },
  {
    name: "halt_deployment_pipeline",
    description: "Halts a CI/CD deployment pipeline for a given cluster. HIGH RISK: requires human approval. Always check finops://erp/department-ledgers.json for active contracts tied to this cluster before proposing this action.",
    input_schema: {
      type: "object",
      properties: {
        cluster_id:    { type: "string", enum: ["PROD-01", "PROD-02", "STAGING-01", "PROD-03", "EU-WEST-01"] },
        severity_flag: { type: "string", enum: ["low", "medium", "critical"] }
      },
      required: ["cluster_id", "severity_flag"]
    }
  },
  {
    name: "reallocate_capital",
    description: "Shifts budget between department ledgers. HIGH RISK: requires human approval. Check the target department's current budget against its floor before proposing this action.",
    input_schema: {
      type: "object",
      properties: {
        source_dept:   { type: "string", enum: ["Engineering", "Security", "UI/Design"] },
        target_dept:   { type: "string", enum: ["Engineering", "Security", "UI/Design"] },
        amount:        { type: "number", minimum: 0 },
        justification: { type: "string", minLength: 10 }
      },
      required: ["source_dept", "target_dept", "amount", "justification"]
    }
  },
  {
    name: "prioritize_engineering_branch",
    description: "Escalates a codebase branch for immediate compute priority and human review. HIGH RISK: requires human approval.",
    input_schema: {
      type: "object",
      properties: {
        branch_id:     { type: "string" },
        urgency_level: { type: "string", enum: ["normal", "high", "critical"] }
      },
      required: ["branch_id", "urgency_level"]
    }
  },
  {
    name: "deploy_canary",
    description: "Initiates a progressive canary deployment for a microservice using Argo Rollouts-style traffic splitting. HIGH RISK: requires human approval. Automatically advances traffic from 10% → 100% in steps, with metric-driven auto-rollback if error_rate > 2% or latency_p99 > 800ms.",
    input_schema: {
      type: "object",
      properties: {
        service_id:  { type: "string", description: "Service name to deploy (e.g. payments-service)" },
        cluster_id:  { type: "string", enum: ["PROD-01", "PROD-02", "STAGING-01", "PROD-03", "EU-WEST-01"] },
        image_tag:   { type: "string", description: "Docker image tag to deploy (e.g. v2.1.0)" },
        strategy:    { type: "string", enum: ["canary", "blue_green"], default: "canary" }
      },
      required: ["service_id", "cluster_id", "image_tag"]
    }
  },
  {
    name: "isolate_compromised_node",
    description: "Quarantines a network node suspected of compromise. HIGH RISK: requires human approval. Check devops://kubernetes/live-clusters.json to confirm the node isn't serving live production traffic before proposing this.",
    input_schema: {
      type: "object",
      properties: {
        node_id: { type: "string" }
      },
      required: ["node_id"]
    }
  }
];

const HIGH_RISK_TOOLS = new Set([
  "halt_deployment_pipeline",
  "reallocate_capital",
  "prioritize_engineering_branch",
  "isolate_compromised_node",
  "deploy_canary"
]);

function isHighRisk(toolName) {
  return HIGH_RISK_TOOLS.has(toolName);
}

module.exports = { TOOL_DEFINITIONS, isHighRisk };

// --- Nitrostack SDK registration (verify with mentor before wiring) ---
//
// const { defineTool } = require('nitrostack');    // adjust to actual SDK export
//
// TOOL_DEFINITIONS.forEach(def => {
//   defineTool(def, async (params) => {
//     // For high-risk tools the actual handler is in the interception flow (index.js).
//     // This stub exists only for SDK registration purposes.
//     throw new Error(`Tool ${def.name} must go through the approval flow.`);
//   });
// });
