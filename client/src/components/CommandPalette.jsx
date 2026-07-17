import { useState, useEffect, useRef, useCallback } from 'react';
import { useGovernanceStore } from '../store/governanceStore.js';
import socket from '../socket.js';

const STATIC_COMMANDS = [
  { id: 'ransomware',   icon: '🔴', label: 'Ransomware Attack',          cmd: 'Ransomware attack detected on SEC-NODE-03, isolate the node and check PROD clusters for lateral movement' },
  { id: 'budget',       icon: '💰', label: 'Budget Crisis',               cmd: 'We are overspending — reallocate ₹200,000 from Engineering to Security immediately' },
  { id: 'deployment',   icon: '🚀', label: 'Deployment Conflict',         cmd: 'Halt the PROD-01 deployment pipeline — check for active contracts first' },
  { id: 'status',       icon: '📊', label: 'Full Status Check',           cmd: 'Give me a full cross-domain status report for DevOps, SecOps, and FinOps' },
  { id: 'canary1',      icon: '🐦', label: 'Canary: payments-service',    cmd: 'Deploy payments-service v2.1.0 as a canary on PROD-01', cat: 'GitOps' },
  { id: 'canary2',      icon: '🐦', label: 'Canary: api-gateway',         cmd: 'Deploy api-gateway v3.0.1 as a canary on PROD-02', cat: 'GitOps' },
  { id: 'bg1',          icon: '🔵', label: 'Blue-Green: PROD-01',         cmd: 'Blue-green deployment of checkout-service v1.5.0 on PROD-01', cat: 'GitOps' },
  { id: 'audit',        icon: '🔐', label: 'Audit Chain Verify',          cmd: 'Verify the integrity of the audit hash chain and report any anomalies', cat: 'Audit' },
];

function buildIndex(actionHistory, serverState) {
  const items = [...STATIC_COMMANDS];

  serverState?.devops?.clusters?.forEach(c => {
    items.push({ id: `c-${c.id}`, icon: c.status === 'healthy' ? '🟢' : '🔴', label: `Status: ${c.id}`, cmd: `Status check for cluster ${c.id}`, cat: 'Clusters' });
  });

  serverState?.secops?.threats?.forEach(t => {
    items.push({ id: `t-${t.id}`, icon: '⚠️', label: `Respond to ${t.id} (${t.severity})`, cmd: `Analyse and respond to threat ${t.id}: ${t.description} on ${t.affected_node}`, cat: 'Threats' });
  });

  actionHistory.slice(-5).forEach((h, i) => {
    items.push({ id: `h-${i}`, icon: h.decision === 'approved' ? '✅' : '❌', label: `Replay: ${h.tool}`, cmd: `Re-evaluate ${h.tool} on ${JSON.stringify(h.params)}`, cat: 'History' });
  });

  return items;
}

export default function CommandPalette() {
  const [open, setOpen]         = useState(false);
  const [query, setQuery]       = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef(null);

  const serverState   = useGovernanceStore(s => s.serverState);
  const actionHistory = useGovernanceStore(s => s.actionHistory);
  const allItems = buildIndex(actionHistory, serverState);

  const filtered = query.trim()
    ? allItems.filter(i => i.label.toLowerCase().includes(query.toLowerCase()) || i.cmd.toLowerCase().includes(query.toLowerCase()))
    : allItems.slice(0, 9);

  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); setOpen(o => !o); setQuery(''); setSelected(0); }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 50); }, [open]);
  useEffect(() => { setSelected(0); }, [query]);

  const execute = useCallback((item) => { socket.emit('user_command', { text: item.cmd }); setOpen(false); setQuery(''); }, []);

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(s => Math.min(s + 1, filtered.length - 1)); }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)); }
    if (e.key === 'Enter' && filtered[selected]) execute(filtered[selected]);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)}>
      <div className="w-full max-w-xl bg-gray-900 border border-gray-700 rounded-xl shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>

        {/* Search bar */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-800">
          <span className="text-gray-500 text-sm font-mono">⌘</span>
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search governance commands…"
            className="flex-1 bg-transparent text-gray-100 text-sm outline-none placeholder:text-gray-600 font-mono"
          />
          <kbd className="text-[10px] text-gray-600 border border-gray-700 px-1.5 py-0.5 rounded font-mono">ESC</kbd>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto py-1">
          {filtered.length === 0 && <p className="text-center text-gray-600 text-sm py-6 font-mono">No commands match "{query}"</p>}
          {filtered.map((item, i) => (
            <button
              key={item.id}
              onClick={() => execute(item)}
              onMouseEnter={() => setSelected(i)}
              className={`w-full flex items-start gap-3 px-4 py-2.5 text-left transition-colors ${selected === i ? 'bg-gray-800' : 'hover:bg-gray-800/50'}`}
            >
              <span className="text-base shrink-0 mt-0.5">{item.icon}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-200">{item.label}</p>
                <p className="text-[11px] text-gray-600 mt-0.5 truncate">{item.cmd}</p>
              </div>
              {item.cat && <span className="ml-auto text-[10px] text-gray-700 shrink-0 mt-0.5 font-mono">{item.cat}</span>}
            </button>
          ))}
        </div>

        {/* Footer hints */}
        <div className="flex gap-4 px-4 py-2 border-t border-gray-800 text-[10px] text-gray-700 font-mono">
          <span><kbd className="border border-gray-700 px-1 rounded">↑↓</kbd> navigate</span>
          <span><kbd className="border border-gray-700 px-1 rounded">↵</kbd> execute</span>
          <span><kbd className="border border-gray-700 px-1 rounded">Ctrl+K</kbd> toggle</span>
        </div>
      </div>
    </div>
  );
}
