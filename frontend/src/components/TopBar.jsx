import { RefreshCw } from 'lucide-react';

export default function TopBar({ onSync, syncing }) {
  return (
    <header className="border-b border-slate-200 bg-white px-6 py-3 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-base font-bold tracking-tight text-slate-900 leading-none">
          FlagstoneOS
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Site Execution &amp; Interlock Portal
        </p>
      </div>

      <div className="flex items-center gap-3">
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
