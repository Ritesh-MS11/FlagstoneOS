import { RefreshCw, ShieldAlert } from 'lucide-react';

const PERSONAS = [
  { id: 1, label: 'Arjun Mehta — Tier 1 (Civil Contractor)' },
  { id: 2, label: 'Priya Nair — Tier 2 (MEP Engineer)' },
  { id: 3, label: 'Rohan Verma — Tier 3 (PMC Supervision)' },
  { id: 4, label: 'Kavita Rao — Tier 4 (Project Lead)' },
  { id: 5, label: 'Vikram Singh — Tier 5 (Executive Client)' },
];

export default function TopBar({ activeUserId, onUserChange, onSync, syncing }) {
  return (
    <header className="border-b border-slate-800 bg-slate-900/95 backdrop-blur px-6 py-3 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-100 leading-none">
            FlagstoneOS
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Active Interlock Command Center
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="persona-select" className="text-xs font-medium text-slate-400">
            Actor Persona:
          </label>
          <select
            id="persona-select"
            value={activeUserId}
            onChange={(e) => onUserChange(Number(e.target.value))}
            className="bg-slate-950 border border-slate-700 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-amber-500"
          >
            {PERSONAS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={onSync}
          disabled={syncing}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          Sync Now
        </button>
      </div>
    </header>
  );
}
