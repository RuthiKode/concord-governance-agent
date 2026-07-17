import { useGovernanceStore } from '../store/governanceStore.js';

const STAGES = [
  { id: 'COMMIT',           label: 'Commit',      icon: '📝' },
  { id: 'BUILD',            label: 'Build',       icon: '⚙️' },
  { id: 'COST_CHECK',       label: 'Cost Check',  icon: '💰' },
  { id: 'CANARY_DEPLOY',    label: 'Canary',      icon: '🚀' },
  { id: 'MONITORING',       label: 'Monitor',     icon: '📡' },
  { id: 'INCIDENT_DETECTED',label: 'Incident',    icon: '⚠️' },
  { id: 'RCA',              label: 'RCA',         icon: '🔍' },
  { id: 'REMEDIATION',      label: 'Remediate',   icon: '🛠️' },
  { id: 'RESOLVED',         label: 'Resolved',    icon: '✅' },
];

export default function PipelineStrip() {
  const stage  = useGovernanceStore(s => s.pipelineStage);
  const detail = useGovernanceStore(s => s.pipelineDetail);

  const activeIndex = STAGES.findIndex(s => s.id === stage);

  return (
    <div className="px-6 py-3 border-b border-gray-800 bg-gray-950 shrink-0">
      <div className="flex items-center gap-1 overflow-x-auto">
        {STAGES.map((s, i) => {
          const isActive = i === activeIndex;
          const isDone   = activeIndex >= 0 && i < activeIndex;
          const isIncidentStage = ['INCIDENT_DETECTED', 'RCA', 'REMEDIATION'].includes(s.id);
          const dim = isIncidentStage && !isActive && !isDone;

          return (
            <div key={s.id} className="flex items-center gap-1 shrink-0">
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] whitespace-nowrap transition-all duration-300 ${
                  isActive
                    ? 'border-indigo-500 bg-indigo-950/60 text-indigo-300 animate-pulse_amber font-semibold'
                    : isDone
                      ? 'border-emerald-800 bg-emerald-950/30 text-emerald-400'
                      : dim
                        ? 'border-gray-900 text-gray-700'
                        : 'border-gray-800 text-gray-500'
                }`}
              >
                <span>{s.icon}</span>
                <span>{s.label}</span>
              </div>
              {i < STAGES.length - 1 && (
                <span className={`text-xs ${i < activeIndex ? 'text-emerald-700' : 'text-gray-800'}`}>→</span>
              )}
            </div>
          );
        })}
      </div>
      {detail && (
        <p className="text-[11px] text-gray-600 mt-1.5 truncate">{detail}</p>
      )}
    </div>
  );
}
