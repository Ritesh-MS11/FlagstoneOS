import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ShieldAlert,
  Play,
  Square,
  Plus,
  X,
  Zap,
  AlertOctagon,
  Clock,
  ChevronDown,
  ChevronRight,
  CheckSquare,
  Square as EmptySquare,
  Users,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import OverrideModal from './OverrideModal';

const WORK_CATEGORIES = [
  'ELECTRICAL',
  'HOT_WORK',
  'CONFINED_SPACE',
  'WORKING_AT_HEIGHT',
  'ISOLATION_LOTO',
  'GENERAL_ACCESS',
];

const ACCESS_MODES = [
  { value: 'CONTROL_ROOM_LOG', label: 'Control-Room Key Desk Log' },
  { value: 'FORMAL_REQUEST', label: 'Formal Contractor Request' },
];

function statusBadge(status) {
  switch (status) {
    case 'ACTIVE':
      return 'bg-emerald-50 text-emerald-700 border-emerald-300';
    case 'APPROVED':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'CONFLICT_BLOCKED':
      return 'bg-rose-50 text-rose-700 border-rose-300';
    case 'REVOKED':
      return 'bg-rose-100 text-rose-900 border-rose-400';
    case 'CLOSED':
      return 'bg-slate-100 text-slate-500 border-slate-200';
    default:
      return 'bg-amber-50 text-amber-800 border-amber-200';
  }
}

function categoryBadge(cat) {
  switch (cat) {
    case 'ELECTRICAL':
    case 'ISOLATION_LOTO':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'HOT_WORK':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'CONFINED_SPACE':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

function formatTimer(windowEnd, nowMs) {
  const diffSec = Math.floor((new Date(windowEnd).getTime() - nowMs) / 1000);
  const abs = Math.abs(diffSec);
  const hrs = Math.floor(abs / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  const secs = abs % 60;
  const formatted = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return { overdue: diffSec < 0, text: diffSec < 0 ? `OVERTIME +${formatted}` : `${formatted} left` };
}

export default function PermitPanel({ permits, zones, tests = [], toggles = [], activeUserId, onRefresh, onToast }) {
  const autoHazardConflict = toggles.find((t) => t.toggleKey === 'E4_AUTO_HAZARD_CONFLICT')?.isEnabled ?? true;
  const [expandedId, setExpandedId] = useState(null);
  const [overrideTarget, setOverrideTarget] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Inline Emergency Revoke state
  const [revokingId, setRevokingId] = useState(null);
  const [revokeReason, setRevokeReason] = useState('');

  // + Log Room Access Drawer form state
  const [form, setForm] = useState({
    accessMode: 'CONTROL_ROOM_LOG',
    zoneId: zones[0]?.id || 2,
    workCategory: 'ELECTRICAL',
    externalPermitRef: '',
    contractorOrg: '',
    crewLeadName: '',
    safetyTrainingId: '',
    crewCount: 2,
    accessDate: new Date().toISOString().slice(0, 10),
    durationHours: 4,
    requiresPowerIsolation: false,
    workSummary: '',
    checklistText:
      'External signed PTW reference verified at key desk\nCrew Safety Training ID & PPE compliance verified\nArea hazard state & emergency egress briefed',
  });

  // Live 1-second tick for ACTIVE shift timers
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const stats = useMemo(() => {
    const activePermits = permits.filter((p) => p.status === 'ACTIVE');
    const activeCrewCount = activePermits.reduce((sum, p) => sum + (p.crewCount || 1), 0);
    const pending = permits.filter((p) => p.status === 'REQUESTED' || p.status === 'APPROVED').length;
    const blocked = permits.filter((p) => p.status === 'CONFLICT_BLOCKED').length;
    const energizedZones = zones.filter(
      (z) =>
        z.hazardState === 'ENERGIZED' ||
        (z.hazardState !== 'COMPLETED' &&
          tests.some(
            (t) =>
              String(t.zoneId) === String(z.id) &&
              (t.triggersEnergized || t.triggersEnergization || t.isHvEnergization) &&
              (t.status || '').toUpperCase() === 'PASSED'
          ))
    );
    return { activeCount: activePermits.length, activeCrewCount, pending, blocked, energizedZones };
  }, [permits, zones]);

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
    setRevokingId(null);
    setRevokeReason('');
  };

  const handleLogAccess = async (e) => {
    e.preventDefault();
    const todayStr = new Date().toISOString().slice(0, 10);
    const start =
      form.accessDate && form.accessDate !== todayStr
        ? new Date(`${form.accessDate}T09:00:00`)
        : new Date();
    const end = new Date(start.getTime() + Number(form.durationHours || 4) * 3600 * 1000);
    const labels = form.checklistText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const created = await apiRequest('/permits', {
        method: 'POST',
        userId: activeUserId,
        body: {
          zoneId: Number(form.zoneId),
          contractorOrg: form.contractorOrg,
          workSummary: form.workSummary,
          windowStart: start.toISOString(),
          windowEnd: end.toISOString(),
          requiresPowerIsolation: form.requiresPowerIsolation,
          accessMode: form.accessMode,
          externalPermitRef: form.externalPermitRef || null,
          workCategory: form.workCategory,
          crewLeadName: form.crewLeadName || null,
          safetyTrainingId: form.safetyTrainingId || null,
          crewCount: Number(form.crewCount) || 1,
          preEntryChecklistLabels: labels,
        },
      });
      onToast('success', 'Room Access Logged', `${created.permitCode} registered on control-room board.`);
      setDrawerOpen(false);
      setForm((prev) => ({
        ...prev,
        externalPermitRef: '',
        contractorOrg: '',
        crewLeadName: '',
        safetyTrainingId: '',
        workSummary: '',
        requiresPowerIsolation: false,
      }));
      setExpandedId(created.id);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleToggleChecklist = async (permitId, item) => {
    try {
      await apiRequest(`/permits/${permitId}/checklist/${item.id}`, {
        method: 'PATCH',
        userId: activeUserId,
        body: { verified: !item.isVerified, remarks: item.remarks || '' },
      });
      onToast(
        'success',
        'Pre-Entry Check Updated',
        `"${item.checkLabel}" marked ${!item.isVerified ? 'VERIFIED' : 'PENDING'}.`
      );
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleAction = async (id, action, label) => {
    if (autoHazardConflict && (action === 'approve' || action === 'activate')) {
      const targetPermit = permits.find((p) => String(p.id) === String(id));
      if (targetPermit && stats.energizedZones.some((z) => String(z.id) === String(targetPermit.zoneId))) {
        onToast?.('error', 'Hazard Interlock Blocked', 'Zone is ENERGIZED by Engine 3 T&C (E4_AUTO_HAZARD_CONFLICT is ON).');
        return;
      }
    }
    try {
      await apiRequest(`/permits/${id}/${action}`, { method: 'POST', userId: activeUserId });
      onToast('success', 'Permit Updated', label);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
      onRefresh();
    }
  };

  const handleOverride = async ({ justification }) => {
    try {
      await apiRequest(`/permits/${overrideTarget.id}/override`, {
        method: 'POST',
        userId: activeUserId,
        body: { justification },
      });
      onToast('success', 'Conflict Overridden', `${overrideTarget.permitCode} approved via authority override.`);
      setOverrideTarget(null);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleEmergencyRevoke = async (e, permitId, permitCode) => {
    e.preventDefault();
    if (!revokeReason.trim()) return;
    try {
      await apiRequest(`/permits/${permitId}/emergency-revoke`, {
        method: 'POST',
        userId: activeUserId,
        body: { reason: revokeReason.trim() },
      });
      onToast('success', 'Emergency Revoke Executed', `${permitCode} immediately revoked — evacuate zone.`);
      setRevokingId(null);
      setRevokeReason('');
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Engine 4: Control-Room Live PTW &amp; Hazard Interlock
          </h2>
          <p className="text-xs text-slate-500">
            Station key-desk access board with work-category conflict matrix, live Engine 3 energization interlocks, and Emergency Revoke.
          </p>
        </div>

        <button
          onClick={() => setDrawerOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Log Room Access
        </button>
      </div>

      {/* Control-Room KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-white border border-slate-200 p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Active Crews Inside
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold text-emerald-700">{stats.activeCount}</span>
            <span className="text-xs text-slate-500">({stats.activeCrewCount} personnel)</span>
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Pending / Approved
          </div>
          <div className="mt-1 text-xl font-bold text-blue-700">{stats.pending}</div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Conflict Blocked
          </div>
          <div className="mt-1 text-xl font-bold text-rose-700">{stats.blocked}</div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Live Energized Zones
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <span className={`text-xl font-bold ${stats.energizedZones.length > 0 ? 'text-amber-700' : 'text-slate-700'}`}>
              {stats.energizedZones.length}
            </span>
            {stats.energizedZones.length > 0 && (
              <Zap className="w-4 h-4 text-amber-600 animate-pulse" />
            )}
          </div>
        </div>
      </div>

      {/* Live ENERGIZED Interlock Banner */}
      {stats.energizedZones.length > 0 && (
        <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 flex items-center gap-2.5 text-xs text-amber-950">
          <Zap className="w-4 h-4 text-amber-600 shrink-0 animate-pulse" />
          <span>
            <b>LIVE HAZARD INTERLOCK:</b> {stats.energizedZones.map((z) => z.zoneCode).join(', ')} currently <b>ENERGIZED</b> by Engine 3 T&amp;C. Room access approvals and activations are automatically blocked.
          </span>
        </div>
      )}

      {/* High-Density Accordion Access Board */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] tracking-wider">
            <tr>
              <th className="w-8 px-3 py-3"></th>
              <th className="px-3 py-3 font-semibold">Permit Code</th>
              <th className="px-3 py-3 font-semibold">Zone / Room</th>
              <th className="px-3 py-3 font-semibold">Category</th>
              <th className="px-3 py-3 font-semibold">Contractor &amp; Crew</th>
              <th className="px-3 py-3 font-semibold">External Ref / Training ID</th>
              <th className="px-3 py-3 font-semibold">Shift Timer</th>
              <th className="px-3 py-3 font-semibold">Date</th>
              <th className="px-3 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {permits.map((p) => {
              const isExpanded = expandedId === p.id;
              const isFinal = p.status === 'CLOSED' || p.status === 'REVOKED';
              const items = p.checklistItems || [];
              const verifiedCount = items.filter((i) => i.isVerified).length;
              const timerInfo = p.status === 'ACTIVE' ? formatTimer(p.windowEnd, nowMs) : null;

              return (
                <Fragment key={p.id}>
                  <tr
                    onClick={() => toggleExpand(p.id)}
                    className={`cursor-pointer transition ${
                      isExpanded ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-3 py-3 text-slate-400">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-blue-600" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">{p.permitCode}</div>
                      <div className="text-[10px] text-slate-500">{p.accessMode}</div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        {p.zoneCode}
                        {p.zoneHazardState === 'ENERGIZED' && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            <Zap className="w-2.5 h-2.5" /> ENERGIZED
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {p.levelName} &bull; {p.roomNo}
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${categoryBadge(p.workCategory)}`}>
                        {p.workCategory}
                      </span>
                      {p.requiresPowerIsolation && (
                        <div className="text-[10px] font-semibold text-amber-700 mt-0.5">
                          Power Isolation Req.
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-900">{p.contractorOrg}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Users className="w-3 h-3" /> {p.crewLeadName || 'Lead N/A'} ({p.crewCount} pax)
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap font-mono text-[11px]">
                      <div className="text-slate-800">{p.externalPermitRef || '—'}</div>
                      <div className="text-slate-500">ID: {p.safetyTrainingId || '—'}</div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {timerInfo ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[11px] font-bold border ${
                            timerInfo.overdue
                              ? 'bg-rose-100 text-rose-800 border-rose-300 animate-pulse'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          <Clock className="w-3 h-3" /> {timerInfo.text}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          {new Date(p.windowStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                          {new Date(p.windowEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap font-mono text-[11px] text-slate-700">
                      {new Date(p.windowStart).toLocaleDateString()}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${statusBadge(p.status)}`}>
                        {p.status}
                      </span>
                    </td>
                  </tr>

                  {/* Expanded Accordion Detail Row */}
                  {isExpanded && (
                    <tr className="bg-slate-50/80">
                      <td colSpan={9} className="px-6 py-4 border-t border-slate-200">
                        <div className="space-y-4">
                          {/* Conflict or Revoke Alert Banners */}
                          {p.conflictReason && (
                            <div className="rounded-lg bg-rose-50 border border-rose-300 px-3.5 py-2.5 flex items-start gap-2.5 text-rose-900 text-xs">
                              <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                              <div>
                                <div className="font-bold">Conflict / Interlock Notice</div>
                                <div className="mt-0.5">{p.conflictReason}</div>
                              </div>
                            </div>
                          )}

                          {p.revokeReason && (
                            <div className="rounded-lg bg-rose-100 border border-rose-400 px-3.5 py-2.5 text-rose-950 text-xs">
                              <b>EMERGENCY REVOKED:</b> {p.revokeReason}
                            </div>
                          )}

                          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                            {/* Pre-Entry Verification Checklist */}
                            <div className="lg:col-span-2 rounded-lg bg-white border border-slate-200 p-3.5 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                                  Pre-Entry Verification Checklist ({verifiedCount}/{items.length} Verified)
                                </h4>
                                <span className="text-[11px] text-slate-500">
                                  Required before activating room entry
                                </span>
                              </div>

                              <div className="divide-y divide-slate-100">
                                {items.map((item) => (
                                  <div
                                    key={item.id}
                                    onClick={() => !isFinal && handleToggleChecklist(p.id, item)}
                                    className={`py-2 flex items-start gap-2.5 ${
                                      isFinal ? 'opacity-75' : 'cursor-pointer hover:bg-slate-50 rounded px-1.5 -mx-1.5'
                                    }`}
                                  >
                                    {item.isVerified ? (
                                      <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                    ) : (
                                      <EmptySquare className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                                    )}
                                    <div className="flex-1 min-w-0">
                                      <div
                                        className={`text-xs font-medium ${
                                          item.isVerified ? 'text-slate-500 line-through' : 'text-slate-900'
                                        }`}
                                      >
                                        {item.checkLabel}
                                        {item.isMandatory && (
                                          <span className="ml-1.5 text-[10px] font-semibold text-rose-600">
                                            *Mandatory
                                          </span>
                                        )}
                                      </div>
                                      {item.remarks && (
                                        <div className="text-[11px] text-slate-500 mt-0.5">{item.remarks}</div>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Work Summary & Control-Room Actions */}
                            <div className="rounded-lg bg-white border border-slate-200 p-3.5 flex flex-col justify-between gap-4">
                              <div className="space-y-1.5 text-xs">
                                <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                                  <KeyRound className="w-3.5 h-3.5 text-slate-500" /> Scope of Work
                                </h4>
                                <p className="text-slate-700">{p.workSummary}</p>
                                {p.activatedAt && (
                                  <div className="text-[11px] text-slate-500 pt-1">
                                    Entry Logged: {new Date(p.activatedAt).toLocaleTimeString()}
                                  </div>
                                )}
                              </div>

                              {/* Inline Emergency Revoke Form */}
                              {revokingId === p.id && (
                                <form
                                  onSubmit={(e) => handleEmergencyRevoke(e, p.id, p.permitCode)}
                                  className="space-y-2 border-t border-rose-200 pt-3"
                                >
                                  <label className="block text-[11px] font-bold text-rose-700">
                                    Emergency Revoke Reason (Mandatory)
                                  </label>
                                  <textarea
                                    required
                                    rows={2}
                                    value={revokeReason}
                                    onChange={(e) => setRevokeReason(e.target.value)}
                                    placeholder="e.g. Unscheduled HV energization / smoke alarm..."
                                    className="w-full rounded-lg border border-rose-300 px-2.5 py-1.5 text-xs"
                                  />
                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setRevokingId(null)}
                                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="submit"
                                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
                                    >
                                      Confirm Revoke
                                    </button>
                                  </div>
                                </form>
                              )}

                              {/* Action Buttons */}
                              {!isFinal && revokingId !== p.id && (
                                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                                  {(p.status === 'REQUESTED' || p.status === 'CONFLICT_BLOCKED') && (
                                    <>
                                      <button
                                        onClick={() => handleAction(p.id, 'approve', `${p.permitCode} approved.`)}
                                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                                      >
                                        <Check className="w-3.5 h-3.5" /> Approve
                                      </button>
                                      <button
                                        onClick={() => setOverrideTarget(p)}
                                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 text-xs font-semibold cursor-pointer"
                                      >
                                        <ShieldAlert className="w-3.5 h-3.5" /> Override
                                      </button>
                                    </>
                                  )}

                                  {p.status === 'APPROVED' && (
                                    <button
                                      onClick={() => handleAction(p.id, 'activate', `${p.permitCode} is now ACTIVE.`)}
                                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                                    >
                                      <Play className="w-3.5 h-3.5" /> Issue Key &amp; Activate Entry
                                    </button>
                                  )}

                                  {(p.status === 'APPROVED' || p.status === 'ACTIVE') && (
                                    <>
                                      <button
                                        onClick={() => handleAction(p.id, 'close', `${p.permitCode} closed & keys returned.`)}
                                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                                      >
                                        <Square className="w-3.5 h-3.5" /> Close
                                      </button>
                                      <button
                                        onClick={() => setRevokingId(p.id)}
                                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                                      >
                                        <AlertOctagon className="w-3.5 h-3.5" /> Emergency Revoke
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* + Log Room Access Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Log Room Access (Control Room)</h3>
                <p className="text-xs text-slate-500">Reference external signed PTW &amp; verify safety induction.</p>
              </div>
              <button onClick={() => setDrawerOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLogAccess} className="p-5 space-y-3.5 overflow-y-auto flex-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Access Mode</label>
                  <select
                    value={form.accessMode}
                    onChange={(e) => setForm({ ...form, accessMode: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    {ACCESS_MODES.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Work Category</label>
                  <select
                    value={form.workCategory}
                    onChange={(e) => setForm({ ...form, workCategory: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    {WORK_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Zone / Plant Room *</label>
                <select
                  value={form.zoneId}
                  onChange={(e) => setForm({ ...form, zoneId: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.zoneCode} — {z.zoneName} ({z.hazardState})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">External Permit Ref</label>
                  <input
                    placeholder="e.g. EXT-PTW-2026-0901"
                    value={form.externalPermitRef}
                    onChange={(e) => setForm({ ...form, externalPermitRef: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Safety Training ID</label>
                  <input
                    placeholder="e.g. HSE-IND-4092"
                    value={form.safetyTrainingId}
                    onChange={(e) => setForm({ ...form, safetyTrainingId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Contractor Org *</label>
                  <input
                    required
                    placeholder="e.g. VoltFlow MEP"
                    value={form.contractorOrg}
                    onChange={(e) => setForm({ ...form, contractorOrg: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Crew Lead Name</label>
                  <input
                    placeholder="Supervisor name"
                    value={form.crewLeadName}
                    onChange={(e) => setForm({ ...form, crewLeadName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Access Date *</label>
                  <input
                    type="date"
                    required
                    value={form.accessDate}
                    onChange={(e) => setForm({ ...form, accessDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Crew Size (pax)</label>
                  <input
                    type="number"
                    min={1}
                    value={form.crewCount}
                    onChange={(e) => setForm({ ...form, crewCount: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Shift Duration (hrs)</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={form.durationHours}
                    onChange={(e) => setForm({ ...form, durationHours: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Work Summary *</label>
                <textarea
                  required
                  rows={2}
                  placeholder="Brief scope of work inside the room..."
                  value={form.workSummary}
                  onChange={(e) => setForm({ ...form, workSummary: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.requiresPowerIsolation}
                  onChange={(e) => setForm({ ...form, requiresPowerIsolation: e.target.checked })}
                />
                Requires Power Isolation (blocks overlapping room permits)
              </label>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pre-Entry Checklist (one mandatory check per line)
                </label>
                <textarea
                  rows={3}
                  value={form.checklistText}
                  onChange={(e) => setForm({ ...form, checklistText: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Log Room Access
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <OverrideModal
        isOpen={!!overrideTarget}
        title="Engine 4: Safety / PTW Permit Conflict Override"
        description={
          overrideTarget
            ? `Override conflict block on ${overrideTarget.permitCode} and force approval.`
            : ''
        }
        onClose={() => setOverrideTarget(null)}
        onConfirm={handleOverride}
      />
    </div>
  );
}
