const mongoose = require('mongoose');
const { Schema } = mongoose;

// ── GovernanceSnapshot (singleton — one live document) ─────────────────────────

const ClusterSchema = new Schema({
  id:                 String,
  status:             { type: String, enum: ['healthy', 'halted', 'isolated'] },
  queue_length:       Number,
  active_deployments: [String],
  prioritized_branches: [{
    branch_id:     String,
    urgency_level: String,
    prioritized_at: String
  }]
}, { _id: false });

const ThreatSchema = new Schema({
  id:            String,
  severity:      String,
  description:   String,
  affected_node: String
}, { _id: false });

const LedgerSchema = new Schema({
  department: String,
  budget:     Number,
  burn_rate:  Number,
  floor:      Number
}, { _id: false });

const ContractSchema = new Schema({
  cluster_id:         String,
  customer:           String,
  penalty_clause_inr: Number,
  deadline:           String
}, { _id: false });

const GovernanceSnapshotSchema = new Schema({
  singleton_id: { type: String, default: 'live', index: true },
  devops: {
    clusters:             [ClusterSchema],
    prioritized_branches: [{ branch_id: String, urgency_level: String, prioritized_at: String }]
  },
  secops: {
    threats:        [ThreatSchema],
    isolated_nodes: [{ node_id: String, isolated_at: String }]
  },
  finops: {
    ledgers:   [LedgerSchema],
    contracts: [ContractSchema]
  },
  iam: {
    active_session: { role: String, name: String }
  },
  weather: {
    last_fetched: String,
    risk_signal:  String,
    condition:    String
  }
}, { timestamps: true });

// ── AuditEntry (append-only with hash chain) ──────────────────────────────────

const AuditEntrySchema = new Schema({
  tool:      String,
  params:    Schema.Types.Mixed,
  decision:  String,
  conflict:  Schema.Types.Mixed,
  role:      String,
  hash:      { type: String, required: true },
  prev_hash: { type: String, required: true },
  ts:        { type: Date, default: Date.now }
});

AuditEntrySchema.index({ ts: -1 });

const GovernanceSnapshot = mongoose.model('GovernanceSnapshot', GovernanceSnapshotSchema);
const AuditEntry         = mongoose.model('AuditEntry', AuditEntrySchema);

module.exports = { GovernanceSnapshot, AuditEntry };
