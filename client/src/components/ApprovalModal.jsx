import { useState, useEffect } from 'react';

function formatRemaining(seconds) {
  if (seconds === null) return null;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function ApprovalModal({ action, queueLength, onDecide }) {
  const [remaining, setRemaining] = useState(null);

  useEffect(() => {
    if (!action?.sla_deadline) { setRemaining(null); return; }

    const tick = () => {
      const ms = new Date(action.sla_deadline) - Date.now();
      setRemaining(Math.max(0, Math.floor(ms / 1000)));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [action?.id]);

  if (!action) return null;

  const hasConflict = action.conflict?.has_conflict;
  const formatted   = formatRemaining(remaining);

  const timerColor = remaining === null
    ? 'text-gray-600'
    : remaining <= 15
      ? 'text-red-400 animate-pulse font-bold'
      : remaining <= 60
        ? 'text-amber-400 font-semibold'
        : 'text-gray-500';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-700 rounded-xl w-full max-w-lg mx-4 shadow-2xl">

        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-100 uppercase tracking-widest">
            Action Requires Approval
          </h2>
          <div className="flex items-center gap-3">
            {formatted && (
              <span className={`text-xs font-mono ${timerColor}`}>
                {formatted}
              </span>
            )}
            {queueLength > 1 && (
              <span className="text-xs bg-amber-900 text-amber-300 px-2 py-0.5 rounded-full font-medium">
                1 of {queueLength} pending
              </span>
            )}
            <span className="text-xs text-gray-500 font-mono">{action.tool_name}</span>
          </div>
        </div>

        {/* Briefing */}
        <div className="px-6 py-4">
          <pre className="text-xs text-gray-300 whitespace-pre-wrap leading-relaxed font-mono bg-gray-950 rounded-lg p-4 border border-gray-800 max-h-48 overflow-y-auto">
            {action.briefing_text}
          </pre>
        </div>

        {/* Conflict callout — shakes on mount via key-based remount */}
        {hasConflict && (
          <div
            key={action.id}
            className="mx-6 mb-4 rounded-lg border border-red-700 bg-red-950/40 px-4 py-3 animate-tremor"
          >
            <p className="text-xs font-semibold text-red-400 uppercase tracking-wider mb-1">
              ⚠️  Conflict Detected — {action.conflict.conflict_type}
            </p>
            <p className="text-sm text-red-300">{action.conflict.message}</p>
          </div>
        )}

        {/* Actions */}
        <div className="px-6 py-4 border-t border-gray-800 flex gap-3 justify-end">
          <button
            onClick={() => onDecide(action.id, 'deny')}
            className="px-5 py-2 rounded-lg text-sm font-medium bg-gray-800 text-gray-300 hover:bg-gray-700 transition-colors"
          >
            Deny
          </button>
          <button
            onClick={() => onDecide(action.id, 'approve')}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-colors ${
              hasConflict
                ? 'bg-red-700 hover:bg-red-600 text-white'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white'
            }`}
          >
            {hasConflict ? 'Override & Approve' : 'Approve'}
          </button>
        </div>

      </div>
    </div>
  );
}
