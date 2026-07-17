import { useGovernanceStore } from '../store/governanceStore.js';

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  return `${Math.floor(m / 60)}h ago`;
}

function keyParam(params) {
  if (params?.cluster_id) return params.cluster_id;
  if (params?.source_dept) return `${params.source_dept} → ${params.target_dept}`;
  if (params?.node_id) return params.node_id;
  if (params?.branch_id) return params.branch_id;
  return '';
}

const DECISION_STYLE = {
  approved:        { border: 'border-green-600',  badge: 'bg-green-900 text-green-300',   label: 'APPROVED' },
  denied:          { border: 'border-red-600',    badge: 'bg-red-900 text-red-300',       label: 'DENIED' },
  auto_denied_sla: { border: 'border-amber-600',  badge: 'bg-amber-900 text-amber-300',   label: 'SLA EXPIRED' },
  auto_resolved:   { border: 'border-indigo-600', badge: 'bg-indigo-900 text-indigo-300', label: 'AUTO-RESOLVED' },
  auto_denied:     { border: 'border-red-700',    badge: 'bg-red-950 text-red-400',       label: 'AUTO-DENIED' }
};

const DEFAULT_STYLE = { border: 'border-gray-600', badge: 'bg-gray-800 text-gray-300', label: 'UNKNOWN' };

export default function ActionHistory() {
  const history = useGovernanceStore(s => s.actionHistory);

  return (
    <div className="bg-gray-950 rounded-lg border border-gray-800">
      <div className="px-4 py-2 border-b border-gray-800 text-xs text-gray-500 uppercase tracking-widest flex items-center justify-between">
        <span>Action History</span>
        <span className="text-gray-700">{history.length} decisions</span>
      </div>

      <div className="max-h-64 overflow-y-auto p-3 space-y-2 text-xs">
        {history.length === 0 && (
          <p className="text-gray-700 text-center mt-4">No decisions yet</p>
        )}
        {[...history].reverse().map((entry, i) => {
          const style = DECISION_STYLE[entry.decision] || DEFAULT_STYLE;
          return (
            <div key={i} className={`border-l-2 ${style.border} pl-3 py-1`}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-gray-300 font-mono">{entry.tool}</span>
                {keyParam(entry.params) && (
                  <span className="text-gray-500">{keyParam(entry.params)}</span>
                )}
                {entry.role && (
                  <span className="text-gray-600 text-[10px]">by {entry.role}</span>
                )}
                {entry.conflict?.has_conflict && (
                  <span className="text-[10px] bg-amber-900 text-amber-300 px-1.5 py-0.5 rounded font-bold">
                    CONFLICT
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${style.badge}`}>
                  {style.label}
                </span>
                <span className="text-gray-700">{timeAgo(entry.ts)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
