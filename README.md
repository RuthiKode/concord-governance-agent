# Concord — Cross-Departmental Governance Agent

> A human-in-the-loop AI governance system that unifies DevOps, SecOps, and FinOps into a single decision layer — with conflict detection, role-based briefings, and mandatory human approval for every high-risk action.

Built for a 24-hour hackathon using the **Nitrostack MCP framework**, **Groq (Llama 4 Scout)**, **React + Vite**, and **Socket.io**.

---

## What It Does

Concord is an AI agent that watches three live data domains simultaneously:

| Domain | What it monitors |
|---|---|
| **DevOps** | Kubernetes cluster health, active deployments, CI/CD queues |
| **SecOps** | Threat intelligence, severity signals, compromised nodes |
| **FinOps** | Department budgets, burn rates, reserve floors, customer contracts |

When you give Concord a command (e.g. *"Halt PROD-01, we're seeing ransomware"*), it:

1. Reads all 4 live resources (DevOps, SecOps, FinOps, IAM) to build context
2. Detects cross-domain conflicts (e.g. halting PROD-01 triggers a ₹40,000 Acme Corp contract penalty)
3. Queues the high-risk action for **human approval** — it never executes autonomously
4. Presents the operator with a full briefing card + conflict callout
5. On approve → mutates live state and logs to audit trail. On deny → discards with no side effects.

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Browser  (React + Vite + Tailwind)  localhost:4000     │
│  ┌──────────────┬──────────────────┬──────────────────┐ │
│  │  Live State  │  Activity Feed   │  Command Panel   │ │
│  │  (StatePanel)│  (ActivityFeed)  │  (Terminal +     │ │
│  │              │  + ActionHistory │   Scenarios)     │ │
│  └──────────────┴──────────────────┴──────────────────┘ │
│                   Socket.io (real-time)                  │
└────────────────────────┬────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────┐
│  Express + Socket.io Server  (server/)                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────────┐  │
│  │ Agent    │  │ Conflict │  │ Pending Actions       │  │
│  │ Loop     │  │ Rules    │  │ Queue + Audit Log     │  │
│  │ (Groq)   │  │          │  │                       │  │
│  └──────────┘  └──────────┘  └──────────────────────┘  │
│  In-memory state: clusters, threats, ledgers, IAM       │
└────────────────────────┬────────────────────────────────┘
                         │  STDIO
┌────────────────────────▼────────────────────────────────┐
│  Nitrostack MCP Server  (my-mcp-server/)                │
│  Tools: halt, reallocate, isolate, prioritize,          │
│         approve, deny, get_pending, get_state_summary,  │
│         simulate_incident, get_audit_log                │
│  Resources: devops, secops, finops, iam, weather        │
│  Widget: governance-dashboard (NitroStudio UI)          │
└─────────────────────────────────────────────────────────┘
```

---

## Project Structure

```
Concord/
├── server/                     # Express + Socket.io backend
│   ├── index.js                # Server entry point, socket event handlers
│   ├── state.js                # In-memory state (clusters, threats, budgets)
│   ├── anthropic.js            # Groq agent loop (tool calling, resource reads)
│   ├── tools.js                # Tool definitions (5 tools incl. read_resource)
│   ├── resources.js            # Resource map (5 URIs → state getters)
│   ├── conflictRules.js        # Cross-domain conflict detection logic
│   ├── promptTemplate.js       # Briefing card builder for approval modal
│   ├── pendingActions.js       # Queue, execute, deny pending actions
│   ├── weatherApi.js           # OpenWeatherMap integration (Chennai DC)
│   └── audit.log               # Append-only JSONL audit trail (auto-created)
│
├── client/                     # React + Vite + Tailwind frontend
│   └── src/
│       ├── App.jsx             # Root: 3-column layout, KPI bar, IAM switcher
│       ├── socket.js           # Socket.io client singleton
│       └── components/
│           ├── StatePanel.jsx  # Live state: clusters, threats, budgets, weather
│           ├── ActivityFeed.jsx# Real-time timestamped event stream
│           ├── ActionHistory.jsx# Completed approve/deny decisions timeline
│           ├── Terminal.jsx    # Command input + 4 scenario fire-drill buttons
│           └── ApprovalModal.jsx# Human approval modal with briefing + conflict
│
├── my-mcp-server/              # Nitrostack MCP server (for NitroStudio)
│   └── src/
│       ├── modules/concord/
│       │   ├── concord.tools.ts     # 10 MCP tools
│       │   ├── concord.resources.ts # 5 MCP resources
│       │   └── concord.prompts.ts   # Incident briefing prompt template
│       ├── state/state.ts           # Shared in-memory state (TypeScript)
│       └── widgets/
│           └── app/governance-dashboard/page.tsx  # NitroStudio widget
│
├── .env                        # GROQ_API_KEY, GROQ_MODEL, WEATHER_API_KEY
└── README.md                   # This file
```

---

## Setup & Running

### Prerequisites
- Node.js 18+
- A free [Groq API key](https://console.groq.com) (no credit card needed)
- (Optional) [OpenWeatherMap](https://openweathermap.org/api) API key for live weather
- (Optional) [NitroStudio](https://nitrostack.ai/studio) desktop app for MCP demo

### 1. Install dependencies

```bash
# Backend
cd server && npm install    # or from root: npm install

# Frontend
cd client && npm install

# Nitrostack MCP server
cd my-mcp-server && npm install
```

### 2. Configure environment

Edit `.env` in the project root:

```env
GROQ_API_KEY=gsk_your_key_here
GROQ_MODEL=meta-llama/llama-4-scout-17b-16e-instruct
WEATHER_API_KEY=your_openweathermap_key   # optional
```

### 3. Build the frontend

```bash
cd client
npm run build
```

### 4. Start the server

```bash
# From project root
node server/index.js
```

Open **http://localhost:4000**

### 5. (Optional) Run the Nitrostack MCP server

```bash
cd my-mcp-server
npx nitrostack-cli dev
```

Then open the project in NitroStudio to use the AI Chat and governance-dashboard widget.

---

## How to Demo

### Web UI demo (localhost:4000)

The **Command Panel** has 4 pre-built scenario buttons:

| Button | What it triggers |
|---|---|
| 🔴 Ransomware Incident | Agent isolates SEC-NODE-03, checks cross-cluster impact |
| 💸 Budget Crisis | Agent proposes reallocation from Engineering → Security |
| 🚀 Deployment Conflict | Agent halts PROD-01, detects ₹40,000 Acme Corp penalty conflict |
| 📋 Status Check | Full cross-domain status report, no high-risk actions |

**What to watch:**
1. Activity Feed lights up with RESOURCE reads (agent reading live state)
2. CONFLICT badge appears if a cross-domain conflict is detected
3. Approval modal pops with full briefing + conflict callout
4. Approve → StatePanel updates live (PROD-01 turns red ● halted)
5. Action History records the decision with timestamp

**IAM Role Switcher** (top-right dropdown): Switch between CISO / FinOps Lead / DevOps Lead / Auditor — the briefing card updates with the active role.

### NitroStudio demo

In NitroStudio AI Chat, type:
- *"Halt PROD-01, we're seeing a critical security signal"* → full governance loop
- *"Call get_state_summary"* → full cross-domain snapshot in one call
- *"Call simulate_incident with ransomware"* → seeds a critical threat into state
- *"Call get_audit_log"* → shows all approved/denied decisions

---

## Key Features

### Human-in-the-Loop Approval
Every high-risk action (halt, isolate, reallocate, prioritize) is intercepted before execution. The agent queues it, builds a briefing, and waits for an explicit human approve or deny. Approval executes the mutation. Denial discards it with no side effects.

### Cross-Domain Conflict Detection
| Trigger | Conflict Type |
|---|---|
| Halt PROD-01 | Contract penalty — Acme Corp ₹40,000, checks deadline |
| Reallocation below floor | Budget floor violation — minimum reserve check |
| Isolate unknown node | Unknown target — node not in threat registry |
| Critical branch priority + low budget | Compute cost warning — Engineering headroom check |
| Any halt during elevated weather | Weather context — Chennai DC operational risk |

### Persistent Audit Log
Every approve/deny decision is appended to `server/audit.log` as JSONL. Readable via:
- `GET /api/audit` — returns full history as JSON array
- `get_audit_log` MCP tool — returns last N entries in NitroStudio

### Live State Dashboard
- **Environment** — Chennai DC weather risk (NORMAL / ELEVATED)
- **DevOps** — Cluster status pills (● healthy / ● halted / ● isolated), deployment tags, prioritized branches
- **SecOps** — Threat severity icons (🔴🟠🟡🔵), quarantined node badges
- **FinOps** — Budget progress bars (green→amber→red as headroom shrinks), contract penalty + countdown

### IAM Role Switcher
Switch the active operator role live from the header. The Groq agent reads the current IAM session before every action and includes the role in every briefing card.

---

## MCP Tools (Nitrostack)

| Tool | Risk | Description |
|---|---|---|
| `halt_deployment_pipeline` | HIGH | Halts CI/CD for a cluster — queued for approval |
| `reallocate_capital` | HIGH | Shifts budget between departments — queued for approval |
| `prioritize_engineering_branch` | HIGH | Escalates branch for compute priority — queued for approval |
| `isolate_compromised_node` | HIGH | Quarantines a network node — queued for approval |
| `approve_action` | — | Executes a queued action against live state |
| `deny_action` | — | Discards a queued action without executing |
| `get_pending_actions` | — | Lists all actions awaiting approval (triggers widget) |
| `get_state_summary` | — | Full cross-domain snapshot in one call |
| `simulate_incident` | — | Seeds ransomware / budget_crisis / deployment_conflict scenario |
| `get_audit_log` | — | Returns last N entries from the audit trail |

## MCP Resources

| URI | Contents |
|---|---|
| `devops://kubernetes/live-clusters.json` | Cluster health, deployments, queue depth |
| `secops://network/threat-intel.json` | Active threats, severity, affected nodes |
| `finops://erp/department-ledgers.json` | Budgets, burn rates, floors, contracts |
| `iam://directory/active-session.json` | Active operator role and identity |
| `weather://live-risk.json` | Live Chennai DC weather risk signal |

---

## Tech Stack

| Layer | Technology |
|---|---|
| AI Model | Groq — `meta-llama/llama-4-scout-17b-16e-instruct` (free tier) |
| MCP Framework | Nitrostack (`@nitrostack/core`) with TypeScript decorators |
| Backend | Node.js + Express + Socket.io |
| Frontend | React 18 + Vite + Tailwind CSS |
| Real-time | Socket.io (bidirectional events) |
| State | In-memory (no database — resets on restart) |
| Weather | OpenWeatherMap API (Chennai, with fallback) |
| Audit | Append-only JSONL file (`server/audit.log`) |

---

## Socket.io Events

| Event | Direction | Payload |
|---|---|---|
| `user_command` | Client → Server | `{ text }` |
| `switch_role` | Client → Server | `{ role, name }` |
| `action_decision` | Client → Server | `{ id, decision }` |
| `state_updated` | Server → Client | Full state snapshot |
| `agent_message` | Server → Client | `{ type, text, ts }` |
| `pending_action` | Server → Client | `{ id, tool_name, params, briefing_text, conflict }` |
| `action_logged` | Server → Client | `{ tool, params, decision, conflict, ts }` |

---

## What Was Built (Chronological)

1. In-memory state model — clusters, threats, ledgers, contracts, IAM, weather
2. 5 MCP resource endpoints and 5 tool definitions
3. Groq agent loop with tool calling and automatic resource-read resolution
4. Conflict detection engine — contract penalty, budget floor, isolation check, weather context
5. Human-in-the-loop approval flow via Socket.io
6. React 3-column dashboard — Live State | Activity Feed | Command
7. ApprovalModal with briefing card, conflict callout, Override & Approve
8. StatePanel — status pills, severity icons, budget progress bars, deadline countdown
9. ActivityFeed — real-time typed event stream with 7 message categories
10. ActionHistory — reverse-chronological approve/deny timeline
11. KPI bar — Clusters Healthy, Active Threats, Pending Approvals, Total Budget
12. IAM Role Switcher — live role change reflected in all agent briefings
13. Scenario Fire-Drill buttons — 4 one-click demo scenarios
14. Weather display — Chennai DC risk signal in StatePanel
15. Multi-action queue — handles multiple pending actions without losing any
16. Per-socket conversation history — no cross-tab contamination
17. Weather refresh loop — auto-refreshes every 5 minutes
18. Persistent audit log — JSONL file + `/api/audit` REST endpoint
19. New conflict rules for all 4 high-risk tools (previously only 2 had rules)
20. Nitrostack governance-dashboard widget — approve/deny from NitroStudio
21. MCP tools: `get_state_summary`, `simulate_incident`, `get_audit_log`
22. Weather resource (`weather://live-risk.json`) in both Express and Nitrostack
