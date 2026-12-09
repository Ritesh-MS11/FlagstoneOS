import { RefreshCw, ShieldCheck } from 'lucide-react';

const PERSONAS = [
  { id: 1, label: 'Arjun Mehta — Tier 1 (Civil Contractor)' },
  { id: 2, label: 'Priya Nair — Tier 2 (MEP Engineer)' },
  { id: 3, label: 'Rohan Verma — Tier 3 (PMC Supervision)' },
  { id: 4, label: 'Kavita Rao — Tier 4 (Project Lead)' },
  { id: 5, label: 'Vikram Singh — Tier 5 (Executive Client)' },
];

export default function TopBar({ activeUserId, onUserChange, onSync, syncing }) {
  return (
    <header className="border-b border-slate-200 bg-white px-6 py-3 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-base font-bold tracking-tight text-slate-900 leading-none">
            FlagstoneOS
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Site Execution &amp; Interlock Portal
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="persona-select" className="text-xs font-medium text-slate-500">
            Active Role:
          </label>
          <select
            id="persona-select"
            value={activeUserId}
            onChange={(e) => onUserChange(Number(e.target.value))}
            className="bg-white border border-slate-300 text-slate-800 text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-600"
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
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-medium text-slate-700 transition disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          Sync
        </button>
      </div>
    </header>
  );
}
