import { useMemo } from 'react';
import {
  Zap,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Users,
  Layers,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';

function handoverBadge(status) {
  switch (status) {
    case 'APPROVED':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'BLOCKED':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'READY':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

function hazardBadge(state) {
  switch (state) {
    case 'ENERGIZED':
      return 'bg-amber-100 text-amber-900 border-amber-400';
    case 'LOCKED_OUT':
      return 'bg-rose-50 text-rose-700 border-rose-300';
    default:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
}

export default function OverviewPanel({
  zones,
  handovers,
  meetings,
  tests,
  permits,
  onNavigate,
}) {
  const kpis = useMemo(() => {
    const blockedHandovers = handovers.filter(
      (h) => h.status !== 'APPROVED' && h.status !== 'OVERRIDDEN' && !!h.blockReason
    ).length;
    const energizedZones = zones.filter((z) => z.hazardState === 'ENERGIZED').length;
    const activePermits = permits.filter((p) => p.status === 'ACTIVE');
    const activeCrewCount = activePermits.reduce((sum, p) => sum + (p.crewCount || 1), 0);
    const conflictPermits = permits.filter((p) => p.status === 'CONFLICT_BLOCKED').length;
    const openDraftMeetings = meetings.filter((m) => m.status !== 'LOCKED').length;
    const passedTests = tests.filter((t) => t.status === 'PASSED').length;

    return {
      totalZones: zones.length,
      blockedHandovers,
      energizedZones,
      activePermitsCount: activePermits.length,
      activeCrewCount,
      conflictPermits,
      openDraftMeetings,
      passedTests,
      totalTests: tests.length,
    };
  }, [zones, handovers, meetings, tests, permits]);

  // Build live bottleneck & interlock alerts across Engines 1, 3, and 4
  const bottlenecks = useMemo(() => {
    const alerts = [];

    zones
      .filter((z) => z.hazardState === 'ENERGIZED')
      .forEach((z) => {
        alerts.push({
          id: `energized-${z.id}`,
          severity: 'HIGH',
          engine: 'Engine 3 -> Engine 4',
          title: `${z.zoneCode} is LIVE ENERGIZED`,
          detail: `${z.zoneName} (${z.roomNo}) is energized; new room access permits are automatically blocked.`,
          targetTab: 'commissioning',
        });
      });

    permits
      .filter((p) => p.status === 'CONFLICT_BLOCKED')
      .forEach((p) => {
        alerts.push({
          id: `ptw-${p.id}`,
          severity: 'HIGH',
          engine: 'Engine 4: PTW',
          title: `${p.permitCode} Conflict Blocked`,
          detail: p.conflictReason || `Permit blocked in ${p.zoneCode}.`,
          targetTab: 'permits',
        });
      });

    handovers
      .filter((h) => h.status !== 'APPROVED' && h.status !== 'OVERRIDDEN' && (h.blockReason || h.liveDelayDays > 0))
      .forEach((h) => {
        alerts.push({
          id: `ho-${h.id}`,
          severity: h.liveDelayDays > 0 ? 'HIGH' : 'MEDIUM',
          engine: 'Engine 1: Handovers',
          title: `${h.zoneCode} (${h.fromDiscipline} -> ${h.toDiscipline})`,
          detail: h.blockReason || `Overdue by +${h.liveDelayDays} day(s) against planned access date.`,
          targetTab: 'handovers',
        });
      });

    tests
      .filter((t) => t.status === 'FAILED')
      .forEach((t) => {
        alerts.push({
          id: `tc-${t.id}`,
          severity: 'MEDIUM',
          engine: 'Engine 3: T&C',
          title: `${t.testCode} FAILED — Retest Required`,
          detail: t.testNotes || `${t.openSnagCount} open snag(s) pending rectification.`,
          targetTab: 'commissioning',
        });
      });

    return alerts;
  }, [zones, handovers, tests, permits]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-bold text-slate-900">Executive Overview</h2>
        <p className="text-xs text-slate-500">
          Live site custody, hazard interlocks, commissioning progress, and control-room occupancy across all zones.
        </p>
      </div>

      {/* Live KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-xl bg-white border border-slate-200 p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-blue-600" /> Tracked Zones
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900">{kpis.totalZones}</div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-rose-600" /> Blocked Handovers
          </div>
          <div className={`mt-1.5 text-2xl font-bold ${kpis.blockedHandovers > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            {kpis.blockedHandovers}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-600" /> Energized Zones
          </div>
          <div className={`mt-1.5 text-2xl font-bold ${kpis.energizedZones > 0 ? 'text-amber-700' : 'text-slate-800'}`}>
            {kpis.energizedZones}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-emerald-600" /> Active PTW Crews
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-emerald-700">{kpis.activePermitsCount}</span>
            <span className="text-xs text-slate-500">({kpis.activeCrewCount} pax)</span>
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" /> T&amp;C Passed
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900">
            {kpis.passedTests}
            <span className="text-sm font-medium text-slate-400"> / {kpis.totalTests}</span>
          </div>
        </div>
      </div>

      {/* Master Zone Status Table (Shared Live Zone Spine) */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Master Zone Status Table (Shared Live Zone Spine)
            </h3>
          </div>
          <span className="text-[11px] text-slate-500">
            Real-time state synchronized across Engines 1, 3 &amp; 4
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-white border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Zone Code</th>
                <th className="px-4 py-2.5 font-semibold">Room / Location</th>
                <th className="px-4 py-2.5 font-semibold">Level / Room / Grid</th>
                <th className="px-4 py-2.5 font-semibold">Custody</th>
                <th className="px-4 py-2.5 font-semibold">Handover Status</th>
                <th className="px-4 py-2.5 font-semibold">Hazard State</th>
                <th className="px-4 py-2.5 font-semibold">Active T&amp;C</th>
                <th className="px-4 py-2.5 font-semibold">Active PTW</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {zones.map((z) => {
                const zoneTests = tests.filter((t) => t.zoneId === z.id);
                const activeTest = zoneTests.find((t) => t.status === 'IN_PROGRESS');
                const activePtw = permits.filter((p) => p.zoneId === z.id && p.status === 'ACTIVE');

                return (
                  <tr key={z.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {z.zoneCode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{z.zoneName}</div>
                      <div className="text-[11px] text-slate-500">{z.corridorSection}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap font-mono text-[11px]">
                      {z.levelName} &bull; {z.roomNo} &bull; {z.gridNo}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold text-[11px]">
                        {z.currentCustodyDiscipline}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${handoverBadge(z.handoverStatus)}`}>
                        {z.handoverStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border ${hazardBadge(z.hazardState)}`}>
                        {z.hazardState === 'ENERGIZED' && <Zap className="w-3 h-3 animate-pulse" />}
                        {z.hazardState}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                      {activeTest ? (
                        <span className="font-mono text-[11px] font-semibold text-blue-700">
                          {activeTest.testCode} (LIVE)
                        </span>
                      ) : (
                        <span className="text-slate-400">
                          {zoneTests.filter((t) => t.status === 'PASSED').length}/{zoneTests.length} Passed
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {activePtw.length > 0 ? (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {activePtw.length} Crew Inside
                        </span>
                      ) : (
                        <span className="text-slate-400">Clear</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Bottleneck & Interlock Feed */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            Live Bottleneck &amp; Interlock Feed ({bottlenecks.length})
          </h3>
        </div>

        {bottlenecks.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            All zones are clear — no active interlocks, blocked handovers, or failed tests.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {bottlenecks.map((b) => (
              <div key={b.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      b.severity === 'HIGH' ? 'text-rose-600' : 'text-amber-600'
                    }`}
                  />
                  <div className="text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{b.title}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                        {b.engine}
                      </span>
                    </div>
                    <p className="text-slate-600 mt-0.5">{b.detail}</p>
                  </div>
                </div>

                <button
                  onClick={() => onNavigate(b.targetTab)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Inspect <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
