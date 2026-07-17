let state = {
  devops: {
    clusters: [
      { id: 'PROD-01',     region: 'Chennai DC',  status: 'healthy', queue_length: 2, active_deployments: ['payments-service', 'checkout-service'] },
      { id: 'PROD-02',     region: 'Chennai DC',  status: 'healthy', queue_length: 0, active_deployments: ['api-gateway', 'auth-service'] },
      { id: 'STAGING-01',  region: 'Chennai DC',  status: 'healthy', queue_length: 0, active_deployments: ['canary-staging'] },
      { id: 'PROD-03',     region: 'Mumbai DC',   status: 'healthy', queue_length: 1, active_deployments: ['inventory-service', 'search-service'] },
      { id: 'EU-WEST-01',  region: 'Frankfurt DC',status: 'healthy', queue_length: 0, active_deployments: ['eu-gateway', 'gdpr-compliance-service'] }
    ],
    deployments: []
  },
  secops: {
    threats: [
      { id: 'THR-01', severity: 'low',    description: 'Unpatched dependency in staging',        affected_node: 'PROD-02' },
      { id: 'THR-02', severity: 'medium', description: 'Anomalous outbound traffic from search-service', affected_node: 'PROD-03' }
    ]
  },
  finops: {
    ledgers: [
      { department: 'Engineering', budget: 500000, burn_rate: 12000, floor: 100000 },
      { department: 'Security',    budget: 150000, burn_rate: 8000,  floor: 20000  },
      { department: 'UI/Design',   budget: 80000,  burn_rate: 3000,  floor: 10000  }
    ],
    contracts: [
      { cluster_id: 'PROD-01', customer: 'Acme Corp', penalty_clause_inr: 40000, deadline: '2026-07-18T18:00:00Z' }
    ]
  },
  iam: {
    active_session: { role: 'CISO', name: 'Chief Information Security Officer' }
  },
  weather: {
    last_fetched: null,
    risk_signal:  null
  },
  pending_actions: []
};

// Optional persistence function injected by index.js after DB connection
let _persistFn = null;

function setPersistFn(fn) {
  _persistFn = fn;
}

function persistState() {
  if (_persistFn) {
    _persistFn(state).catch(err => console.warn('[db] persist failed:', err.message));
  }
}

function getState()  { return state; }
function getDevops() { return state.devops; }
function getSecops() { return state.secops; }
function getFinops() { return state.finops; }
function getIam()    { return state.iam; }
function getWeather(){ return state.weather; }

// Hydrate in-memory state from a DB snapshot (called at startup)
function hydrateFromDB(doc) {
  if (doc.devops)  state.devops  = doc.devops;
  if (doc.secops)  state.secops  = doc.secops;
  if (doc.finops)  state.finops  = doc.finops;
  if (doc.iam)     state.iam     = doc.iam;
  if (doc.weather) state.weather = doc.weather;
}

function setWeather(data) {
  state.weather = { ...data, last_fetched: new Date().toISOString() };
  persistState();
}

function setIamSession({ role, name }) {
  state.iam.active_session = { role, name };
  persistState();
}

function haltCluster(clusterId) {
  const cluster = state.devops.clusters.find(c => c.id === clusterId);
  if (cluster) {
    cluster.status = 'halted';
    cluster.active_deployments = [];
  }
  persistState();
}

function reallocateCapital(sourceDept, targetDept, amount) {
  const src = state.finops.ledgers.find(l => l.department === sourceDept);
  const tgt = state.finops.ledgers.find(l => l.department === targetDept);
  if (src && tgt) {
    src.budget -= amount;
    tgt.budget += amount;
  }
  persistState();
}

function prioritizeBranch(branchId, urgencyLevel) {
  if (!state.devops.prioritized_branches) state.devops.prioritized_branches = [];
  state.devops.prioritized_branches.push({
    branch_id:      branchId,
    urgency_level:  urgencyLevel,
    prioritized_at: new Date().toISOString()
  });
  persistState();
}

function isolateNode(nodeId) {
  state.devops.clusters.forEach(c => {
    if (c.id === nodeId) c.status = 'isolated';
  });
  if (!state.secops.isolated_nodes) state.secops.isolated_nodes = [];
  const alreadyIsolated = state.secops.isolated_nodes.some(n => n.node_id === nodeId);
  if (!alreadyIsolated) {
    state.secops.isolated_nodes.push({ node_id: nodeId, isolated_at: new Date().toISOString() });
  }
  persistState();
}

function addPendingAction(action)  { state.pending_actions.push(action); }
function removePendingAction(id)   { state.pending_actions = state.pending_actions.filter(a => a.id !== id); }
function getPendingAction(id)      { return state.pending_actions.find(a => a.id === id); }

function addDeployment(dep) {
  if (!state.devops.deployments) state.devops.deployments = [];
  state.devops.deployments.push(dep);
}
function updateDeployment(id, patch) {
  const dep = state.devops.deployments?.find(d => d.id === id);
  if (dep) Object.assign(dep, patch);
}
function removeDeployment(id) {
  if (state.devops.deployments) state.devops.deployments = state.devops.deployments.filter(d => d.id !== id);
}

module.exports = {
  getState, getDevops, getSecops, getFinops, getIam, getWeather,
  setWeather, setIamSession,
  haltCluster, reallocateCapital, prioritizeBranch, isolateNode,
  addDeployment, updateDeployment, removeDeployment,
  addPendingAction, removePendingAction, getPendingAction,
  hydrateFromDB, setPersistFn
};
