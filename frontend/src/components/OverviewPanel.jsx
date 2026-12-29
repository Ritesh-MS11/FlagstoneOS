const normalizeStatus = (val) => String(val || '').trim().toUpperCase();

const isHandoverBlocked = (zone) => {
  const status = normalizeStatus(zone.handoverStatus || zone.status);
  return status === 'BLOCKED' || status === 'REJECTED' || status === 'ON_HOLD';
};

const isZoneEnergized = (zone) => {
  const hazard = normalizeStatus(zone.hazardState || zone.safetyStatus || zone.energizationStatus);
  return hazard === 'ENERGIZED' || hazard.includes('25KV') || hazard.includes('LIVE');
};

const isZoneCompleted = (zone) => {
  const hazard = normalizeStatus(zone.hazardState || zone.safetyStatus || zone.energizationStatus);
  return hazard === 'COMPLETED';
};

// Sort zones physically along the corridor by chainage (e.g., Ch. 04+200 -> 04+450 -> 05+100)
const parseChainage = (locationText = '') => {
  const match = locationText.match(/(\d+)\+(\d+)/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  return parseInt(match[1], 10) * 1000 + parseInt(match[2], 10);
};

export default function OverviewPanel({
  zones = [],
  handovers = [],
  tests = [],
  onNavigate,
}) {
  const sortedZones = [...zones]
    .map((z) => {
      const zoneTests = tests.filter((t) => String(t.zoneId) === String(z.id));
      const tcPassedCount = zoneTests.filter((t) => normalizeStatus(t.status) === 'PASSED').length;
      const tcTotalCount = zoneTests.length;
      return {
        ...z,
        tcPassedCount,
        tcTotalCount,
      };
    })
    .sort(
      (a, b) =>
        parseChainage(a.corridorSection || a.corridor || a.location) -
        parseChainage(b.corridorSection || b.corridor || b.location)
    );

  const isZoneHandoverBlocked = (zone) => {
    const zoneHandovers = handovers.filter((h) => String(h.zoneId) === String(zone.id));
    if (zoneHandovers.length > 0) {
      return zoneHandovers.some((h) => {
        const s = normalizeStatus(h.status);
        const isFinal = s === 'APPROVED' || s === 'OVERRIDDEN';
        if (isFinal) return false;
        return s === 'BLOCKED' || s === 'REJECTED' || s === 'RECTIFICATION_REQUIRED' || s === 'ON_HOLD' || !!h.blockReason;
      });
    }
    return isHandoverBlocked(zone);
  };

  const blockedHandovers = sortedZones.filter(isZoneHandoverBlocked);
  const energizedZones = sortedZones.filter(
    (z) =>
      isZoneEnergized(z) ||
      (!isZoneCompleted(z) &&
        tests.some(
          (t) =>
            String(t.zoneId) === String(z.id) &&
            (t.triggersEnergized || t.triggersEnergization || t.isHvEnergization) &&
            normalizeStatus(t.status) === 'PASSED'
        ))
  );
  const completedZones = sortedZones.filter(isZoneCompleted);
  const pendingTcZones = sortedZones.filter((z) => z.tcTotalCount > 0 && z.tcPassedCount < z.tcTotalCount);

  // Build Exception-Only Action Panel items (only Red & Amber items)
  const exceptions = [
    ...blockedHandovers.map((z) => ({
      id: `ho-${z.id}`,
      severity: 'CRITICAL',
      engine: 'Engine 1 · Handover',
      targetTab: 'handovers',
      zoneCode: z.zoneCode,
      title: `${z.zoneName} handover is BLOCKED`,
      meta: `Custody: ${z.currentCustodyDiscipline || 'Unassigned'} · ${z.levelName || z.corridorSection || ''}`,
    })),
    ...energizedZones.map((z) => ({
      id: `hv-${z.id}`,
      severity: 'CRITICAL',
      engine: 'Engine 3 · 25kV Hazard',
      targetTab: 'commissioning',
      zoneCode: z.zoneCode,
      title: `${z.zoneName} is ENERGIZED (25kV LIVE)`,
      meta: `Active HV Interlock · Custody: ${z.currentCustodyDiscipline || 'SYSTEMS'}`,
    })),
    ...pendingTcZones.map((z) => ({
      id: `tc-${z.id}`,
      severity: 'WARNING',
      engine: 'Engine 3 · T&C',
      targetTab: 'commissioning',
      zoneCode: z.zoneCode,
      title: `${z.zoneName} has pending T&C gates (${z.tcPassedCount}/${z.tcTotalCount} Passed)`,
      meta: `Custody: ${z.currentCustodyDiscipline || 'MEP'} · ${z.levelName || ''}`,
    })),
  ];

  return (
    <div className="space-y-6">
      {/* 1. Header & Slim Exception Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Executive Overview</h1>
          <p className="text-sm text-slate-500">
            Corridor spatial status, active custody, and site exceptions across all tracked zones.
          </p>
        </div>

        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${
              blockedHandovers.length > 0
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-slate-50 text-slate-500 border-slate-200'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${blockedHandovers.length > 0 ? 'bg-rose-600' : 'bg-slate-300'}`} />
            {blockedHandovers.length} Blocked {blockedHandovers.length === 1 ? 'Handover' : 'Handovers'}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${
              energizedZones.length > 0
                ? 'bg-amber-50 text-amber-800 border-amber-300'
                : 'bg-slate-50 text-slate-500 border-slate-200'
            }`}
          >
            ⚡ {energizedZones.length} Active 25kV
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${
              pendingTcZones.length > 0
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-slate-50 text-slate-500 border-slate-200'
            }`}
          >
            {pendingTcZones.length} Pending T&amp;C
          </span>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            ✓ {completedZones.length} {completedZones.length === 1 ? 'Zone' : 'Zones'} Completed
          </span>
        </div>
      </div>

      {/* 2. Split Main View: Corridor Spatial Spine (Left) + Active Exceptions & Blockers (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT (65% / 8 cols): Corridor Spatial Spine */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Corridor Spatial Spine
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Zones ordered physically by chainage along the alignment
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {sortedZones.length} Tracked Zones
            </span>
          </div>

          {/* Connected Vertical Rail */}
          <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
            {sortedZones.map((zone) => {
              const blocked = isHandoverBlocked(zone);
              const energized = isZoneEnergized(zone);
              const completed = isZoneCompleted(zone);
              const passed = zone.tcPassedCount ?? 0;
              const total = zone.tcTotalCount ?? 0;
              const pct = total > 0 ? Math.round((passed / total) * 100) : 0;

              const nodeColor = blocked
                ? 'border-l-rose-500 bg-rose-50/20'
                : energized
                ? 'border-l-amber-500 bg-amber-50/20'
                : completed
                ? 'border-l-indigo-500 bg-white'
                : 'border-l-emerald-500 bg-white';

              const dotColor = blocked
                ? 'bg-rose-500 ring-rose-100'
                : energized
                ? 'bg-amber-500 ring-amber-100'
                : completed
                ? 'bg-indigo-500 ring-indigo-100'
                : 'bg-emerald-500 ring-emerald-100';

              return (
                <div key={zone.id} className="relative">
                  {/* Corridor Rail Node Dot */}
                  <span
                    className={`absolute -left-[22px] top-5 w-3.5 h-3.5 rounded-full ring-4 ${dotColor}`}
                  />

                  <div
                    className={`border border-slate-200 border-l-4 ${nodeColor} rounded-xl p-4 transition hover:shadow-sm`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                            {zone.zoneCode}
                          </span>
                          <span className="text-xs font-semibold text-slate-500">
                            {zone.corridorSection || ''}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 mt-1">{zone.zoneName}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {zone.levelName} · {zone.roomNo} · {zone.gridNo}
                        </p>
                      </div>

                      {/* Custody Badge */}
                      <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold uppercase tracking-wide">
                        Custody: {zone.currentCustodyDiscipline || 'N/A'}
                      </span>
                    </div>

                    {/* Compact Cross-Engine Status Strip */}
                    <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                      {/* Handover */}
                      <div className="flex items-center justify-between sm:justify-start sm:gap-2">
                        <span className="text-[11px] font-semibold uppercase text-slate-400">
                          Handover
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            blocked
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {normalizeStatus(zone.handoverStatus || 'APPROVED')}
                        </span>
                      </div>

                      {/* Hazard / Lifecycle */}
                      <div className="flex items-center justify-between sm:justify-start sm:gap-2">
                        <span className="text-[11px] font-semibold uppercase text-slate-400">
                          Hazard
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            energized
                              ? 'bg-amber-100 text-amber-800'
                              : completed
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {normalizeStatus(zone.hazardState || 'SAFE')}
                        </span>
                      </div>

                      {/* T&C Progress */}
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-1">
                          <span>T&amp;C Gates</span>
                          <span>
                            {passed}/{total} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct === 100 ? 'bg-emerald-500' : 'bg-amber-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT (35% / 4 cols): Active Exceptions & Blockers */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Active Exceptions &amp; Blockers
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Items requiring immediate attention
              </p>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                exceptions.length > 0
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {exceptions.length}
            </span>
          </div>

          {exceptions.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No active blockers, hazards, or stalled gates across the corridor.
            </div>
          ) : (
            <div className="space-y-3">
              {exceptions.map((item) => (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-xl border ${
                    item.severity === 'CRITICAL'
                      ? 'bg-rose-50/60 border-rose-200'
                      : 'bg-amber-50/60 border-amber-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        item.severity === 'CRITICAL' ? 'text-rose-700' : 'text-amber-700'
                      }`}
                    >
                      {item.engine}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-slate-700 bg-white/80 px-1.5 py-0.5 rounded border border-slate-200">
                      {item.zoneCode}
                    </span>
                  </div>

                  <p className="text-xs font-bold text-slate-900 mt-1.5">{item.title}</p>
                  <p className="text-[11px] text-slate-600 mt-1">{item.meta}</p>

                  {typeof onNavigate === 'function' && (
                    <button
                      type="button"
                      onClick={() => onNavigate(item.targetTab)}
                      className="mt-2.5 text-[11px] font-semibold text-slate-900 hover:underline cursor-pointer"
                    >
                      Inspect in Engine →
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
