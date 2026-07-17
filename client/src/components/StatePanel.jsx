import { useGovernanceStore } from '../store/governanceStore.js';
import TopologyMap from './TopologyMap.jsx';

function BudgetBar({ budget, floor }) {
  const safeRange = budget - floor;
  const pct = safeRange > 0 ? Math.max(0, Math.min(100, (safeRange / budget) * 100)) : 0;
  const color = pct < 20 ? 'bg-red-500' : pct < 50 ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <div className="w-full bg-gray-800 rounded-full h-1.5 mt-1.5">
      <div className={`h-1.5 rounded-full transition-all duration-500 ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function Countdown({ deadline }) {
  const diff = new Date(deadline) - Date.now();
  if (diff <= 0) return <span className="text-red-400">EXPIRED</span>;
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const urgent = h < 24;
  return (
    <span className={urgent ? 'text-amber-400 font-semibold' : 'text-gray-500'}>
      {h}h {m}m remaining{urgent ? ' ⚠️' : ''}
    </span>
  );
}

function timeAgo(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  return `${Math.floor(m / 60)}h ago`;
}

const STATUS_PILL = {
  healthy:  'bg-green-900 text-green-300 border border-green-700',
  halted:   'bg-red-900 text-red-300 border border-red-700',
  isolated: 'bg-amber-900 text-amber-300 border border-amber-700',
};

const SEV_ICON = { critical: '🔴', high: '🟠', medium: '🟡', low: '🔵' };

const URGENCY_PILL = {
  critical: 'bg-red-900 text-red-300 border border-red-700',
  high:     'bg-amber-900 text-amber-300 border border-amber-700',
  normal:   'bg-gray-800 text-gray-400 border border-gray-700',
};

export default function StatePanel() {
  const state = useGovernanceStore(s => s.serverState);

  if (!state) return (
    <div className="bg-gray-950 rounded-lg border border-gray-800 p-4 text-gray-600 text-sm">
      Connecting…
    </div>
  );

  const { devops, secops, finops, weather } = state;
  const elevated = weather?.risk_signal === 'elevated';

  return (
    <div className="bg-gray-950 rounded-lg border border-gray-800 overflow-auto h-full">
      <div className="px-4 py-2 border-b border-gray-800 text-xs text-gray-500 uppercase tracking-widest">
        Live State
      </div>

      <div className="p-4 space-y-6 text-sm">

        {/* Infrastructure Topology */}
        <section>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">
            Infrastructure Topology
          </h3>
          <TopologyMap />
        </section>

        {/* Weather / Environment */}
        {weather && (
          <section>
            <h3 className="text-xs font-semibold text-sky-400 uppercase tracking-widest mb-3">
              Environment — Chennai DC
            </h3>
            <div className={`bg-gray-900 rounded-lg p-3 border flex items-center justify-between transition-all duration-500 ${
              elevated ? 'border-amber-700/60 animate-pulse_amber' : 'border-gray-800'
            }`}>
              <div>
                <p className="text-gray-200 text-xs">{weather.condition || 'Unknown'}</p>
                <p className="text-gray-600 text-[10px] mt-1">{timeAgo(weather.last_fetched)}</p>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                elevated
                  ? 'bg-amber-900 text-amber-300 border border-amber-700 animate-pulse_amber'
                  : 'bg-green-900 text-green-300 border border-green-700'
              }`}>
                ● {elevated ? 'ELEVATED' : 'NORMAL'}
              </span>
            </div>
          </section>
        )}

        {/* DevOps */}
        <section>
          <h3 className="text-xs font-semibold text-indigo-400 uppercase tracking-widest mb-3">
            DevOps — Clusters
          </h3>
          <div className="space-y-3">
            {devops.clusters.map(c => (
              <div key={c.id} className="bg-gray-900 rounded-lg p-3 border border-gray-800">
                <div className="flex items-center justify-between">
                  <span className="text-gray-200 font-mono text-xs">{c.id}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_PILL[c.status] || STATUS_PILL.healthy}`}>
                    ● {c.status}
                  </span>
                </div>
                {c.active_deployments?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {c.active_deployments.map(d => (
                      <span key={d} className="text-[10px] bg-indigo-950 text-indigo-400 border border-indigo-800 px-1.5 py-0.5 rounded">
                        {d}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {devops.prioritized_branches?.length > 0 && (
            <div className="mt-3 space-y-2">
              <p className="text-[10px] text-gray-600 uppercase tracking-widest">Prioritized Branches</p>
              {devops.prioritized_branches.map((b, i) => (
                <div key={i} className="bg-gray-900 rounded-lg p-3 border border-indigo-900/50 flex items-center justify-between">
                  <span className="text-gray-300 font-mono text-xs">{b.branch_id}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${URGENCY_PILL[b.urgency_level] || URGENCY_PILL.normal}`}>
                    {b.urgency_level}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SecOps */}
        <section>
          <h3 className="text-xs font-semibold text-red-400 uppercase tracking-widest mb-3">
            SecOps — Threats
          </h3>
          {secops.threats.length === 0
            ? <p className="text-gray-600 text-xs">No active threats</p>
            : (
              <div className="space-y-2">
                {secops.threats.map(t => (
                  <div
                    key={t.id}
                    className={`bg-gray-900 rounded-lg p-3 border transition-all duration-500 ${
                      t.severity === 'critical'
                        ? 'border-red-700/70 animate-pulse_ring'
                        : 'border-gray-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-gray-300 text-xs">{SEV_ICON[t.severity] || '⚪'} {t.id}</span>
                      <span className="text-[10px] bg-gray-800 text-gray-400 px-1.5 py-0.5 rounded">{t.affected_node}</span>
                    </div>
                    <p className="text-gray-500 text-[11px] mt-1">{t.description}</p>
                  </div>
                ))}
              </div>
            )
          }

          {secops.isolated_nodes?.length > 0 && (
            <div className="mt-3 space-y-2">
              <p className="text-[10px] text-gray-600 uppercase tracking-widest">Quarantined Nodes</p>
              {secops.isolated_nodes.map((n, i) => (
                <div key={i} className="bg-red-950/30 rounded-lg p-3 border border-red-800/50 flex items-center justify-between">
                  <span className="text-red-300 font-mono text-xs">{n.node_id}</span>
                  <span className="text-[10px] bg-red-900 text-red-300 border border-red-700 px-2 py-0.5 rounded-full font-bold">
                    QUARANTINED
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* FinOps */}
        <section>
          <h3 className="text-xs font-semibold text-emerald-400 uppercase tracking-widest mb-3">
            FinOps — Budgets
          </h3>
          <div className="space-y-3">
            {finops.ledgers.map(l => (
              <div key={l.department} className="bg-gray-900 rounded-lg p-3 border border-gray-800">
                <div className="flex justify-between items-center">
                  <span className="text-gray-300 text-xs">{l.department}</span>
                  <span className="text-gray-100 font-mono text-xs">₹{l.budget.toLocaleString()}</span>
                </div>
                <BudgetBar budget={l.budget} floor={l.floor} />
                <div className="flex justify-between mt-1.5 text-[10px] text-gray-600">
                  <span>burn ₹{l.burn_rate.toLocaleString()}/mo</span>
                  <span>floor ₹{l.floor.toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>

          {finops.contracts?.map(c => (
            <div key={c.cluster_id} className="mt-3 bg-amber-950/30 border border-amber-800/40 rounded-lg p-3 text-xs">
              <div className="flex justify-between text-amber-400 font-medium mb-1">
                <span>{c.cluster_id} → {c.customer}</span>
                <span>₹{c.penalty_clause_inr.toLocaleString()} penalty</span>
              </div>
              <Countdown deadline={c.deadline} />
            </div>
          ))}
        </section>

      </div>
    </div>
  );
}
