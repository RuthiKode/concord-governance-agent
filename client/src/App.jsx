import { useEffect } from 'react';
import { useGovernanceStore } from './store/governanceStore.js';
import Terminal from './components/Terminal.jsx';
import StatePanel from './components/StatePanel.jsx';
import ActivityFeed from './components/ActivityFeed.jsx';
import ActionHistory from './components/ActionHistory.jsx';
import ApprovalModal from './components/ApprovalModal.jsx';
import DeploymentTracker from './components/DeploymentTracker.jsx';
import CommandPalette from './components/CommandPalette.jsx';
import PipelineStrip from './components/PipelineStrip.jsx';

function KpiBar() {
  const serverState  = useGovernanceStore(s => s.serverState);
  const pendingQueue = useGovernanceStore(s => s.pendingQueue);

  if (!serverState) return null;
  const { devops, secops, finops } = serverState;
  const healthyClusters = devops.clusters.filter(c => c.status === 'healthy').length;
  const totalClusters   = devops.clusters.length;
  const threatCount     = secops.threats.length;
  const totalBudget     = finops.ledgers.reduce((s, l) => s + l.budget, 0);
  const anyNearFloor    = finops.ledgers.some(l => ((l.budget - l.floor) / l.floor) < 0.20);
  const pendingCount    = pendingQueue.length;

  const chip = (label, value, color) => (
    <div className={`flex flex-col items-center px-5 py-2 rounded-lg border ${color}`}>
      <span className="text-xl font-bold leading-none">{value}</span>
      <span className="text-[10px] uppercase tracking-widest mt-1 opacity-70">{label}</span>
    </div>
  );

  return (
    <div className="flex gap-3 px-6 py-3 border-b border-gray-800 bg-gray-950 shrink-0">
      {chip('Clusters Healthy', `${healthyClusters}/${totalClusters}`,
        healthyClusters === totalClusters ? 'border-green-800 text-green-300' : 'border-red-800 text-red-300')}
      {chip('Active Threats', threatCount,
        threatCount > 0 ? 'border-red-800 text-red-300' : 'border-green-800 text-green-300')}
      {chip('Pending Approvals', pendingCount,
        pendingCount > 0 ? 'border-amber-800 text-amber-300' : 'border-gray-800 text-gray-500')}
      {chip('Total Budget', `₹${(totalBudget / 1000).toFixed(0)}k`,
        anyNearFloor ? 'border-amber-800 text-amber-300' : 'border-emerald-800 text-emerald-300')}
    </div>
  );
}

export default function App() {
  const currentUser  = useGovernanceStore(s => s.currentUser);
  const connected    = useGovernanceStore(s => s.connected);
  const activityLog  = useGovernanceStore(s => s.activityLog);
  const actionHistory = useGovernanceStore(s => s.actionHistory);
  const pendingQueue = useGovernanceStore(s => s.pendingQueue);
  const { checkAuth, login, initSocketListeners, handleDecision, logout } = useGovernanceStore(s => s);

  useEffect(() => {
    checkAuth();
    // Silent auto-login: if no session was restored, sign in as CISO behind the scenes.
    const token = localStorage.getItem('concord_token');
    if (!token) login('ciso', 'demo123').catch(() => {});
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    return initSocketListeners();
  }, [currentUser]);

  if (!currentUser) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-950 text-gray-600 text-sm">
      Connecting…
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-3 border-b border-gray-800 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-lg font-bold tracking-tight text-white">Concord</span>
          <span className="text-xs text-gray-500">cross-departmental governance agent</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-xs text-gray-400">
            <span className="font-semibold text-gray-200">{currentUser.role}</span>
            <span className="text-gray-600 ml-1">— {currentUser.name}</span>
          </div>
          <span className="text-xs text-gray-700">{activityLog.length} events · {actionHistory.length} decisions</span>
          <div className={`flex items-center gap-2 text-xs ${connected ? 'text-green-400' : 'text-red-400'}`}>
            <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
            {connected ? 'live' : 'disconnected'}
          </div>
          <kbd className="text-[10px] text-gray-700 border border-gray-800 px-1.5 py-0.5 rounded font-mono hidden sm:block">
            Ctrl+K
          </kbd>
          <button
            onClick={logout}
            className="text-xs text-gray-600 hover:text-gray-300 transition-colors border border-gray-800 hover:border-gray-600 px-2 py-1 rounded"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* KPI bar */}
      <KpiBar />

      {/* Pipeline stage strip */}
      <PipelineStrip />

      {/* 3-column body */}
      <div className="flex-1 grid grid-cols-3 gap-4 p-4 overflow-hidden" style={{ height: 'calc(100vh - 153px)' }}>
        <div className="col-span-1 overflow-y-auto">
          <StatePanel />
        </div>
        <div className="col-span-1 flex flex-col gap-4 overflow-hidden">
          <div className="flex-1 min-h-0">
            <ActivityFeed />
          </div>
          <div className="shrink-0">
            <ActionHistory />
          </div>
        </div>
        <div className="col-span-1">
          <Terminal />
          <DeploymentTracker />
        </div>
      </div>

      <CommandPalette />

      <ApprovalModal
        action={pendingQueue[0] || null}
        queueLength={pendingQueue.length}
        onDecide={handleDecision}
      />
    </div>
  );
}
