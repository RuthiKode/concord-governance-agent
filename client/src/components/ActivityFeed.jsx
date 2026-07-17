import { useRef, useEffect } from 'react';
import { useGovernanceStore } from '../store/governanceStore.js';

const TYPE_CONFIG = {
  user:     { label: 'CMD',      cls: 'bg-cyan-900 text-cyan-300',     text: 'text-cyan-200'   },
  resource: { label: 'RESOURCE', cls: 'bg-blue-900 text-blue-300',     text: 'text-blue-200'   },
  agent:    { label: 'AGENT',    cls: 'bg-indigo-900 text-indigo-300', text: 'text-gray-200'   },
  conflict: { label: 'CONFLICT', cls: 'bg-amber-900 text-amber-300',   text: 'text-amber-200'  },
  critical: { label: 'CRITICAL', cls: 'bg-red-900 text-red-200 font-bold animate-tremor', text: 'text-red-200 font-semibold' },
  approved: { label: 'APPROVED', cls: 'bg-green-900 text-green-300',   text: 'text-green-200'  },
  denied:   { label: 'DENIED',   cls: 'bg-red-900 text-red-300',       text: 'text-red-200'    },
  rollback: { label: 'ROLLBACK', cls: 'bg-orange-900 text-orange-300 font-bold', text: 'text-orange-200' },
  promoted: { label: 'PROMOTED', cls: 'bg-emerald-900 text-emerald-300 font-bold', text: 'text-emerald-200' },
  rca:      { label: 'RCA',      cls: 'bg-purple-900 text-purple-300', text: 'text-purple-200' },
  error:    { label: 'ERROR',    cls: 'bg-red-900 text-red-400',       text: 'text-red-300'    },
};

const SEV_CLR = { critical: 'text-red-400', high: 'text-orange-400', medium: 'text-amber-400', low: 'text-blue-400' };

function RcaCard({ chainData }) {
  if (!chainData) return null;
  return (
    <div className="mt-1 bg-gray-900/80 border border-purple-800/40 rounded-lg p-2 text-[10px] space-y-1">
      {chainData.chain?.map((step, i) => (
        <div key={i} className="flex items-start gap-1.5">
          <span className="text-gray-600 shrink-0">{i === 0 ? '●' : '↓'}</span>
          <span className="text-gray-500 shrink-0 font-mono">{step.node}</span>
          <span className="text-gray-600">—</span>
          <span className={SEV_CLR[step.severity] || 'text-gray-400'}>{step.event}</span>
        </div>
      ))}
      {chainData.root_cause && (
        <div className="pt-1 border-t border-purple-800/30 text-red-400 font-semibold">
          Root cause: {chainData.root_cause}
        </div>
      )}
    </div>
  );
}

function ts(iso) {
  return new Date(iso).toLocaleTimeString('en-GB', { hour12: false });
}

export default function ActivityFeed() {
  const log = useGovernanceStore(s => s.activityLog);
  const containerRef = useRef(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [log]);

  return (
    <div className="flex flex-col h-full bg-gray-950 rounded-lg border border-gray-800">
      <div className="px-4 py-2 border-b border-gray-800 text-xs text-gray-500 uppercase tracking-widest flex items-center justify-between">
        <span>Activity Feed</span>
        <span className="text-gray-700">{log.length} events</span>
      </div>

      <div ref={containerRef} className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
        {log.length === 0 && (
          <p className="text-gray-700 text-center mt-8">Waiting for agent activity…</p>
        )}
        {log.map((entry, i) => {
          const cfg = TYPE_CONFIG[entry.type] || TYPE_CONFIG.agent;
          return (
            <div key={i} className="flex gap-2 items-start">
              <span className="text-gray-600 font-mono shrink-0 mt-0.5 w-16">{ts(entry.ts)}</span>
              <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wider ${cfg.cls}`}>
                {cfg.label}
              </span>
              <div className="flex-1 min-w-0">
                <span className={`leading-relaxed break-all ${cfg.text}`}>{entry.text}</span>
                {entry.type === 'rca' && <RcaCard chainData={entry.chainData} />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
