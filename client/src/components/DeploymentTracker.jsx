import { useGovernanceStore } from '../store/governanceStore.js';

const STRATEGY_BADGE = {
  canary:     'bg-indigo-900/70 text-indigo-300 border border-indigo-700',
  blue_green: 'bg-blue-900/70 text-blue-300 border border-blue-700'
};

export default function DeploymentTracker() {
  const serverState = useGovernanceStore(s => s.serverState);
  const deployments = serverState?.devops?.deployments || [];

  if (deployments.length === 0) return null;

  return (
    <div className="bg-gray-950 rounded-lg border border-gray-800 mt-4">
      <div className="px-4 py-2 border-b border-gray-800 text-xs text-gray-500 uppercase tracking-widest flex items-center justify-between">
        <span>Progressive Delivery</span>
        <span className="text-gray-700">{deployments.length} rollout{deployments.length > 1 ? 's' : ''}</span>
      </div>

      <div className="p-3 space-y-3">
        {deployments.map(dep => {
          const isRolledBack = dep.status === 'rolled_back';
          const isComplete   = dep.status === 'complete';
          const borderCls    = isRolledBack ? 'border-red-800 animate-tremor' : isComplete ? 'border-green-800' : 'border-indigo-800/60';
          const barCls       = isRolledBack ? 'bg-red-500' : isComplete ? 'bg-green-500' : 'bg-indigo-500';
          const statusLabel  = isRolledBack ? '⚡ ROLLED BACK' : isComplete ? '✅ PROMOTED' : dep.phase || 'PROGRESSING';
          const statusClr    = isRolledBack ? 'text-red-400' : isComplete ? 'text-green-400' : 'text-amber-400';

          return (
            <div key={dep.id} className={`bg-gray-900 rounded-lg p-3 border text-xs ${borderCls}`}>
              {/* Header */}
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-gray-200 font-mono">{dep.service_id}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${STRATEGY_BADGE[dep.strategy] || STRATEGY_BADGE.canary}`}>
                    {(dep.strategy || 'canary').toUpperCase().replace('_', '-')}
                  </span>
                </div>
                <span className={`text-[10px] font-mono ${statusClr}`}>{statusLabel}</span>
              </div>

              {/* Traffic split bar */}
              <div className="mb-2">
                <div className="flex justify-between text-[10px] text-gray-600 mb-1">
                  <span>stable {100 - dep.traffic_pct}%</span>
                  <span>canary {dep.traffic_pct}%</span>
                </div>
                <div className="w-full h-2 bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className={`h-2 rounded-full transition-all duration-1000 ${barCls}`}
                    style={{ width: `${dep.traffic_pct}%` }}
                  />
                </div>
              </div>

              {/* Metrics */}
              {dep.metrics && (dep.metrics.error_rate > 0 || dep.metrics.latency_p99 > 0) && (
                <div className="flex gap-4 text-[10px]">
                  <span className={dep.metrics.error_rate > 2 ? 'text-red-400' : 'text-green-400'}>
                    err {dep.metrics.error_rate?.toFixed(2)}%
                  </span>
                  <span className={dep.metrics.latency_p99 > 800 ? 'text-red-400' : 'text-emerald-400'}>
                    p99 {dep.metrics.latency_p99?.toFixed(0)}ms
                  </span>
                  <span className="text-gray-600">v{dep.image_tag} → {dep.cluster_id}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
