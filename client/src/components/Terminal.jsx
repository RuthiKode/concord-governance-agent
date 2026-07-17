import { useRef } from 'react';
import socket from '../socket.js';

const SCENARIOS = [
  {
    label: '🔴 Ransomware',
    cmd: "URGENT: SEC-NODE-03 is showing ransomware indicators. Isolate it immediately and check if we need to halt any PROD clusters."
  },
  {
    label: '💸 Budget Crisis',
    cmd: "Engineering is burning too fast. Reallocate ₹200,000 from Engineering to Security to cover the incident response team."
  },
  {
    label: '🚀 Deployment Conflict',
    cmd: "Halt the PROD-01 deployment pipeline — we're seeing critical error rates. Check for any contract implications first."
  },
  {
    label: '📋 Status Check',
    cmd: "Give me a full cross-domain status report: clusters, active threats, budget health, and any pending approvals."
  },
];

export default function Terminal() {
  const inputRef = useRef(null);

  function submit(text) {
    if (!text?.trim()) return;
    socket.emit('user_command', { text: text.trim() });
    if (inputRef.current) inputRef.current.value = '';
  }

  function handleSubmit(e) {
    e.preventDefault();
    submit(inputRef.current?.value);
  }

  function handleScenario(cmd) {
    submit(cmd);
  }

  return (
    <div className="bg-gray-950 rounded-lg border border-gray-800 flex flex-col gap-0">
      <div className="px-4 py-2 border-b border-gray-800 text-xs text-gray-500 uppercase tracking-widest">
        Command
      </div>

      {/* Fire-drill buttons */}
      <div className="p-3 border-b border-gray-800">
        <p className="text-[10px] text-gray-600 uppercase tracking-widest mb-2">Scenarios</p>
        <div className="grid grid-cols-2 gap-2">
          {SCENARIOS.map(s => (
            <button
              key={s.label}
              onClick={() => handleScenario(s.cmd)}
              className="text-[11px] text-left px-3 py-2 rounded-lg bg-gray-900 border border-gray-700 text-gray-300 hover:border-indigo-600 hover:text-indigo-300 hover:bg-indigo-950/30 transition-colors leading-snug"
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Free-text input */}
      <div className="px-4 py-3 text-[11px] text-gray-600 leading-relaxed">
        Or type a custom governance command:
      </div>
      <form onSubmit={handleSubmit} className="border-t border-gray-800 flex items-center px-4 py-3 gap-2">
        <span className="text-cyan-500 text-sm select-none">❯</span>
        <input
          ref={inputRef}
          className="flex-1 bg-transparent outline-none text-sm text-gray-100 placeholder-gray-600"
          placeholder="e.g. Halt PROD-01, we're seeing a critical security signal."
          autoFocus
        />
      </form>
    </div>
  );
}
