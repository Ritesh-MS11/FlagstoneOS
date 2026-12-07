import { Zap, Lock, CheckCircle2, AlertTriangle } from 'lucide-react';

function handoverBadge(status) {
  switch (status) {
    case 'READY':
      return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
    case 'BLOCKED':
      return 'bg-rose-500/15 text-rose-400 border-rose-500/40';
    case 'APPROVED':
    case 'HANDED_OVER':
      return 'bg-sky-500/15 text-sky-400 border-sky-500/30';
    default:
      return 'bg-slate-800 text-slate-300 border-slate-700';
  }
}

function hazardBadge(state) {
  switch (state) {
    case 'ENERGIZED':
      return 'bg-amber-500/20 text-amber-300 border-amber-500/50 animate-pulse';
    case 'LOCKED_OUT':
      return 'bg-orange-500/15 text-orange-400 border-orange-500/40';
    default:
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25';
  }
}

export default function ZoneSpineStrip({ zones }) {
  return (
    <section className="border-b border-slate-800 bg-slate-950/90 px-6 py-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Shared Live Zone Spine ({zones.length} Zones)
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {zones.map((z) => (
          <div
            key={z.id}
            className="rounded-lg bg-slate-900 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-slate-100">
                  {z.zoneCode}
                </span>
                <span className="text-[11px] text-slate-400 truncate">
                  {z.currentCustodyDiscipline}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5">{z.zoneName}</p>
            </div>

            <div className="flex flex-col items-end gap-1 shrink-0">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${handoverBadge(
                  z.handoverStatus
                )}`}
              >
                {z.handoverStatus === 'BLOCKED' ? (
                  <Lock className="w-3 h-3" />
                ) : (
                  <CheckCircle2 className="w-3 h-3" />
                )}
                {z.handoverStatus}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${hazardBadge(
                  z.hazardState
                )}`}
              >
                {z.hazardState === 'ENERGIZED' ? (
                  <Zap className="w-3 h-3" />
                ) : z.hazardState === 'LOCKED_OUT' ? (
                  <AlertTriangle className="w-3 h-3" />
                ) : null}
                {z.hazardState}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
