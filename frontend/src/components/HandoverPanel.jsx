import { Fragment, useState } from 'react';
import {
  Check,
  ShieldAlert,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Plus,
  X,
  AlertTriangle,
  RotateCcw,
  Send,
  CheckSquare,
  Square,
  Clock,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import OverrideModal from './OverrideModal';

const DISCIPLINES = ['CIVIL', 'MEP', 'TVS', 'VAC', 'SYSTEMS', 'E&M', 'COMPLETED'];

function statusBadge(status, isBlocked) {
  if (status === 'APPROVED' || status === 'OVERRIDDEN') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (status === 'RECTIFICATION_REQUIRED') {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  if (isBlocked) {
    return 'bg-amber-50 text-amber-800 border-amber-300';
  }
  return 'bg-blue-50 text-blue-700 border-blue-200';
}

export default function HandoverPanel({ handovers, zones, activeUserId, onRefresh, onToast }) {
  const [expandedId, setExpandedId] = useState(null);
  const [overrideTarget, setOverrideTarget] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Reject / Resubmit inline state per handover
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectionText, setRejectionText] = useState('');
  const [resubmitNotes, setResubmitNotes] = useState('');

  // New Handover Drawer form state
  const [newForm, setNewForm] = useState({
    zoneId: zones[0]?.id || 1,
    fromDiscipline: 'CIVIL',
    toDiscipline: 'MEP',
    plannedAccessDate: new Date().toISOString().slice(0, 10),
    proofNotes: '',
    checklistText:
      'Civil structure & waterproofing verified\nDebris cleared & safe room access confirmed\nMEP / Systems interface cutouts & sleeves ready',
  });

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
    setRejectingId(null);
    setRejectionText('');
    setResubmitNotes('');
  };

  const handleToggleChecklist = async (handoverId, item) => {
    try {
      await apiRequest(`/handovers/${handoverId}/checklist/${item.id}`, {
        method: 'PATCH',
        userId: activeUserId,
        body: { completed: !item.isCompleted, remarks: item.remarks || '' },
      });
      onToast(
        'success',
        'Checklist Updated',
        `"${item.itemLabel}" marked ${!item.isCompleted ? 'CLEARED' : 'PENDING'}.`
      );
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleApprove = async (id) => {
    try {
      await apiRequest(`/handovers/${id}/approve`, {
        method: 'POST',
        userId: activeUserId,
        body: { proofNotes: 'Approved via Room Handover Register' },
      });
      onToast('success', 'Handover Approved', `Handover #${id} approved and custody transferred.`);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
      onRefresh();
    }
  };

  const handleReject = async (e, id) => {
    e.preventDefault();
    if (!rejectionText.trim()) return;
    try {
      await apiRequest(`/handovers/${id}/reject`, {
        method: 'POST',
        userId: activeUserId,
        body: { rejectionReason: rejectionText.trim() },
      });
      onToast('success', 'Returned for Rectification', `Handover #${id} returned to contractor.`);
      setRejectingId(null);
      setRejectionText('');
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleResubmit = async (e, id) => {
    e.preventDefault();
    if (!resubmitNotes.trim()) return;
    try {
      await apiRequest(`/handovers/${id}/resubmit`, {
        method: 'POST',
        userId: activeUserId,
        body: { rectificationNotes: resubmitNotes.trim() },
      });
      onToast('success', 'Handover Resubmitted', `Handover #${id} resubmitted for verification.`);
      setResubmitNotes('');
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleOverride = async ({ justification, waiveDelay }) => {
    try {
      await apiRequest(`/handovers/${overrideTarget.id}/override`, {
        method: 'POST',
        userId: activeUserId,
        body: { justification, waiveDelay },
      });
      onToast('success', 'Manual Override Recorded', `Handover #${overrideTarget.id} overridden.`);
      setOverrideTarget(null);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleCreateHandover = async (e) => {
    e.preventDefault();
    const labels = newForm.checklistText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await apiRequest('/handovers', {
        method: 'POST',
        userId: activeUserId,
        body: {
          zoneId: Number(newForm.zoneId),
          fromDiscipline: newForm.fromDiscipline,
          toDiscipline: newForm.toDiscipline,
          plannedAccessDate: newForm.plannedAccessDate,
          proofNotes: newForm.proofNotes,
          readinessChecklistLabels: labels,
        },
      });
      onToast('success', 'Handover Created', 'New room handover passport registered.');
      setDrawerOpen(false);
      setNewForm((prev) => ({ ...prev, proofNotes: '' }));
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
            Engine 1: Room &amp; Zone Handovers
          </h2>
          <p className="text-xs text-slate-500">
            Civil access schedule alignment, physical readiness gates, delay tracking, and rectification workflow.
          </p>
        </div>

        <button
          onClick={() => setDrawerOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Handover
        </button>
      </div>

      {/* High-Density Accordion Register Table */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] tracking-wider">
            <tr>
              <th className="w-8 px-3 py-3"></th>
              <th className="px-3 py-3 font-semibold">Level</th>
              <th className="px-3 py-3 font-semibold">Room / Zone</th>
              <th className="px-3 py-3 font-semibold">Room No</th>
              <th className="px-3 py-3 font-semibold">Grid No</th>
              <th className="px-3 py-3 font-semibold">Custody</th>
              <th className="px-3 py-3 font-semibold">Planned Access</th>
              <th className="px-3 py-3 font-semibold">Delay</th>
              <th className="px-3 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {handovers.map((h) => {
              const isExpanded = expandedId === h.id;
              const isFinal = h.status === 'APPROVED' || h.status === 'OVERRIDDEN';
              const isBlocked = !isFinal && !!h.blockReason;
              const delay = h.liveDelayDays ?? h.delayDays ?? 0;
              const items = h.readinessItems || [];
              const clearedCount = items.filter((i) => i.isCompleted).length;

              return (
                <Fragment key={h.id}>
                  <tr
                    onClick={() => toggleExpand(h.id)}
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
                    <td className="px-3 py-3 text-slate-600 whitespace-nowrap">{h.levelName}</td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-900">{h.zoneName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{h.zoneCode}</div>
                    </td>
                    <td className="px-3 py-3 font-mono text-slate-700 whitespace-nowrap">{h.roomNo}</td>
                    <td className="px-3 py-3 font-mono text-slate-600 whitespace-nowrap">{h.gridNo}</td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                        {h.fromDiscipline}
                        <ArrowRight className="w-3 h-3 text-slate-400" />
                        {h.toDiscipline}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                      {h.plannedAccessDate}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {delay > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          <Clock className="w-3 h-3" /> +{delay}d
                        </span>
                      ) : h.delayAttributedTo === 'WAIVED_BY_LEAD' ? (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                          Waived
                        </span>
                      ) : (
                        <span className="text-slate-400">On Time</span>
                      )}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${statusBadge(
                          h.status,
                          isBlocked
                        )}`}
                      >
                        {isBlocked && h.status === 'REQUESTED' ? 'BLOCKED' : h.status}
                      </span>
                    </td>
                  </tr>

                  {/* Expanded Accordion Detail Row */}
                  {isExpanded && (
                    <tr className="bg-slate-50/80">
                      <td colSpan={9} className="px-6 py-4 border-t border-slate-200">
                        <div className="space-y-4">
                          {/* Explicit Block / Rejection Banner */}
                          {h.blockReason && !isFinal && (
                            <div className="rounded-lg bg-amber-50 border border-amber-300 px-3.5 py-2.5 flex items-start gap-2.5 text-amber-900">
                              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                              <div>
                                <div className="font-semibold text-xs">Gate Block Reason</div>
                                <div className="text-xs mt-0.5">{h.blockReason}</div>
                              </div>
                            </div>
                          )}

                          {h.rejectionReason && (
                            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-rose-900 text-xs">
                              <span className="font-semibold">Last Rejection Reason: </span>
                              {h.rejectionReason}
                              {h.rectificationNotes && (
                                <div className="mt-1 text-slate-700">
                                  <span className="font-semibold">Contractor Rectification: </span>
                                  {h.rectificationNotes}
                                </div>
                              )}
                            </div>
                          )}

                          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                            {/* Physical Readiness Checklist */}
                            <div className="lg:col-span-2 rounded-lg bg-white border border-slate-200 p-3.5 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <h4 className="text-xs font-bold text-slate-800">
                                  Physical Readiness Checklist ({clearedCount}/{items.length} Cleared)
                                </h4>
                                <span className="text-[11px] text-slate-500">
                                  Click items to toggle readiness
                                </span>
                              </div>

                              <div className="divide-y divide-slate-100">
                                {items.map((item) => (
                                  <div
                                    key={item.id}
                                    onClick={() => !isFinal && handleToggleChecklist(h.id, item)}
                                    className={`py-2 flex items-start gap-2.5 ${
                                      isFinal ? 'opacity-75' : 'cursor-pointer hover:bg-slate-50 rounded px-1.5 -mx-1.5'
                                    }`}
                                  >
                                    {item.isCompleted ? (
                                      <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                    ) : (
                                      <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                                    )}
                                    <div className="flex-1 min-w-0">
                                      <div
                                        className={`text-xs font-medium ${
                                          item.isCompleted ? 'text-slate-500 line-through' : 'text-slate-900'
                                        }`}
                                      >
                                        {item.itemLabel}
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

                            {/* Metadata & Action Controls */}
                            <div className="rounded-lg bg-white border border-slate-200 p-3.5 flex flex-col justify-between gap-4">
                              <div className="space-y-2 text-xs">
                                <h4 className="font-bold text-slate-800">Handover Details</h4>
                                <div className="text-slate-600">
                                  <span className="font-medium text-slate-800">Actual Date: </span>
                                  {h.actualHandoverDate || 'Pending'}
                                </div>
                                <div className="text-slate-600">
                                  <span className="font-medium text-slate-800">Delay Attribution: </span>
                                  {h.delayAttributedTo || (delay > 0 ? `${h.fromDiscipline} (Projected)` : 'None')}
                                </div>
                                {h.proofNotes && (
                                  <div className="text-slate-600">
                                    <span className="font-medium text-slate-800">Notes: </span>
                                    {h.proofNotes}
                                  </div>
                                )}
                              </div>

                              {/* Resubmit Form (when RECTIFICATION_REQUIRED) */}
                              {h.status === 'RECTIFICATION_REQUIRED' && (
                                <form onSubmit={(e) => handleResubmit(e, h.id)} className="space-y-2 border-t border-slate-100 pt-3">
                                  <label className="block text-[11px] font-semibold text-slate-700">
                                    Rectification Notes (Resubmit to PMC)
                                  </label>
                                  <textarea
                                    required
                                    rows={2}
                                    value={resubmitNotes}
                                    onChange={(e) => setResubmitNotes(e.target.value)}
                                    placeholder="Describe rectification completed..."
                                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                                  />
                                  <button
                                    type="submit"
                                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                                  >
                                    <Send className="w-3.5 h-3.5" /> Resubmit Handover
                                  </button>
                                </form>
                              )}

                              {/* Inline Reject Form */}
                              {rejectingId === h.id && (
                                <form onSubmit={(e) => handleReject(e, h.id)} className="space-y-2 border-t border-slate-100 pt-3">
                                  <label className="block text-[11px] font-semibold text-rose-700">
                                    Mandatory Rejection Reason
                                  </label>
                                  <textarea
                                    required
                                    rows={2}
                                    value={rejectionText}
                                    onChange={(e) => setRejectionText(e.target.value)}
                                    placeholder="Specify defect or missing readiness item..."
                                    className="w-full rounded-lg border border-rose-300 px-2.5 py-1.5 text-xs"
                                  />
                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setRejectingId(null)}
                                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="submit"
                                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                                    >
                                      Confirm Reject
                                    </button>
                                  </div>
                                </form>
                              )}

                              {/* Action Buttons */}
                              {!isFinal && rejectingId !== h.id && (
                                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                                  {h.status !== 'RECTIFICATION_REQUIRED' && (
                                    <button
                                      onClick={() => handleApprove(h.id)}
                                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                                    >
                                      <Check className="w-3.5 h-3.5" /> Approve
                                    </button>
                                  )}
                                  {h.status !== 'RECTIFICATION_REQUIRED' && (
                                    <button
                                      onClick={() => setRejectingId(h.id)}
                                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold cursor-pointer"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" /> Reject
                                    </button>
                                  )}
                                  <button
                                    onClick={() => setOverrideTarget(h)}
                                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 text-xs font-semibold cursor-pointer"
                                  >
                                    <ShieldAlert className="w-3.5 h-3.5" /> Tier 4+ Override Gate
                                  </button>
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

      {/* + New Handover Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">New Room Handover</h3>
                <p className="text-xs text-slate-500">Register a zone custody transfer &amp; readiness gate.</p>
              </div>
              <button
                onClick={() => setDrawerOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateHandover} className="p-5 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Zone / Room *</label>
                <select
                  value={newForm.zoneId}
                  onChange={(e) => setNewForm({ ...newForm, zoneId: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.zoneCode} — {z.zoneName} ({z.roomNo})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">From Discipline</label>
                  <select
                    value={newForm.fromDiscipline}
                    onChange={(e) => setNewForm({ ...newForm, fromDiscipline: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  >
                    {DISCIPLINES.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">To Discipline</label>
                  <select
                    value={newForm.toDiscipline}
                    onChange={(e) => setNewForm({ ...newForm, toDiscipline: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  >
                    {DISCIPLINES.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Planned Access Date *</label>
                <input
                  type="date"
                  required
                  value={newForm.plannedAccessDate}
                  onChange={(e) => setNewForm({ ...newForm, plannedAccessDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Physical Readiness Checklist (one mandatory item per line)
                </label>
                <textarea
                  rows={4}
                  value={newForm.checklistText}
                  onChange={(e) => setNewForm({ ...newForm, checklistText: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Notes</label>
                <textarea
                  rows={2}
                  value={newForm.proofNotes}
                  onChange={(e) => setNewForm({ ...newForm, proofNotes: e.target.value })}
                  placeholder="Optional site readiness remarks..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Create Handover
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <OverrideModal
        isOpen={!!overrideTarget}
        title="Engine 1: Tier 4+ Handover Override"
        description={
          overrideTarget
            ? `Bypass readiness gate-blockers and force custody transfer to ${overrideTarget.toDiscipline}.`
            : ''
        }
        showWaiveDelay={true}
        onClose={() => setOverrideTarget(null)}
        onConfirm={handleOverride}
      />
    </div>
  );
}
