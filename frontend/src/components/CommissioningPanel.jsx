import { useMemo, useState } from 'react';
import {
  Play,
  CheckCircle2,
  XCircle,
  Zap,
  AlertTriangle,
  Lock,
  Plus,
  X,
  RotateCcw,
  CheckSquare,
  Square,
  ChevronRight,
  Wrench,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../api/client';

const DISCIPLINES = ['MEP', 'TVS', 'VAC', 'SYSTEMS', 'E&M', 'CIVIL', 'FIRE'];

function statusBadge(status) {
  switch (status) {
    case 'PASSED':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'FAILED':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'IN_PROGRESS':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'READY':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-slate-100 text-slate-500 border-slate-200';
  }
}

function snagBadge(severity) {
  switch (severity) {
    case 'CRITICAL':
      return 'bg-rose-100 text-rose-800 border-rose-300';
    case 'MAJOR':
      return 'bg-amber-100 text-amber-800 border-amber-300';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

export default function CommissioningPanel({ tests, zones, activeUserId, onRefresh, onToast }) {
  const [selectedTestId, setSelectedTestId] = useState(tests[0]?.id || null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Snag logging & rectification state
  const [snagForm, setSnagForm] = useState({ description: '', severity: 'MAJOR' });
  const [rectifyingSnagId, setRectifyingSnagId] = useState(null);
  const [rectifyNotes, setRectifyNotes] = useState('');

  // + New Test Drawer form state
  const [newTestForm, setNewTestForm] = useState({
    testCode: '',
    zoneId: zones[0]?.id || 1,
    testName: '',
    discipline: 'SYSTEMS',
    sequenceOrder: 1,
    prerequisiteTestId: '',
    triggersEnergized: false,
    witnessName: 'Rohan Verma',
    witnessOrg: 'Metro PMC Supervision',
    checklistText:
      'Test instrument calibration certificate verified\nArea safety clearance & isolation confirmed\nWitness sign-off on test readings',
  });

  const selectedTest = tests.find((t) => t.id === selectedTestId) || tests[0] || null;

  // Group tests by zone for the Domino Sequence Stepper
  const groupedByZone = useMemo(() => {
    const groups = new Map();
    for (const t of tests) {
      if (!groups.has(t.zoneId)) {
        groups.set(t.zoneId, {
          zoneId: t.zoneId,
          zoneCode: t.zoneCode,
          zoneName: t.zoneName,
          levelName: t.levelName,
          roomNo: t.roomNo,
          zoneHazardState: t.zoneHazardState,
          items: [],
        });
      }
      groups.get(t.zoneId).items.push(t);
    }
    return Array.from(groups.values());
  }, [tests]);

  const energizedZones = useMemo(
    () => groupedByZone.filter((g) => g.zoneHazardState === 'ENERGIZED'),
    [groupedByZone]
  );

  const handleStart = async (id) => {
    try {
      await apiRequest(`/tc/tests/${id}/start`, { method: 'POST', userId: activeUserId });
      onToast('success', 'Test Started', `Test #${id} is now IN_PROGRESS.`);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleComplete = async (id, result) => {
    try {
      await apiRequest(`/tc/tests/${id}/complete`, {
        method: 'POST',
        userId: activeUserId,
        body: { result, notes: `Completed as ${result} via T&C Domino Console` },
      });
      onToast('success', `Test ${result}`, `Test #${id} marked ${result}.`);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleRetest = async (id) => {
    try {
      await apiRequest(`/tc/tests/${id}/retest`, { method: 'POST', userId: activeUserId });
      onToast('success', 'Retest Queued', `Test #${id} reset to READY for retest.`);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleToggleChecklist = async (testId, item) => {
    try {
      await apiRequest(`/tc/tests/${testId}/checklist/${item.id}`, {
        method: 'PATCH',
        userId: activeUserId,
        body: { verified: !item.isVerified, remarks: item.remarks || '' },
      });
      onToast(
        'success',
        'Verification Updated',
        `"${item.stepLabel}" marked ${!item.isVerified ? 'VERIFIED' : 'PENDING'}.`
      );
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleLogSnag = async (e, testId) => {
    e.preventDefault();
    if (!snagForm.description.trim()) return;
    try {
      await apiRequest(`/tc/tests/${testId}/snags`, {
        method: 'POST',
        userId: activeUserId,
        body: snagForm,
      });
      onToast(
        'success',
        'Snag Logged',
        snagForm.severity === 'CRITICAL'
          ? 'CRITICAL snag recorded — active test auto-failed for rectification.'
          : 'Snag recorded on test pack.'
      );
      setSnagForm({ description: '', severity: 'MAJOR' });
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleRectifySnag = async (e, testId, snagId) => {
    e.preventDefault();
    if (!rectifyNotes.trim()) return;
    try {
      await apiRequest(`/tc/tests/${testId}/snags/${snagId}/rectify`, {
        method: 'PATCH',
        userId: activeUserId,
        body: { rectificationNotes: rectifyNotes.trim() },
      });
      onToast('success', 'Snag Rectified', `Snag #${snagId} marked RECTIFIED.`);
      setRectifyingSnagId(null);
      setRectifyNotes('');
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleCloseSnag = async (testId, snagId) => {
    try {
      await apiRequest(`/tc/tests/${testId}/snags/${snagId}/close`, {
        method: 'PATCH',
        userId: activeUserId,
      });
      onToast('success', 'Snag Closed', `Snag #${snagId} verified & closed.`);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleCreateTest = async (e) => {
    e.preventDefault();
    const steps = newTestForm.checklistText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const created = await apiRequest('/tc/tests', {
        method: 'POST',
        userId: activeUserId,
        body: {
          testCode: newTestForm.testCode,
          zoneId: Number(newTestForm.zoneId),
          testName: newTestForm.testName,
          discipline: newTestForm.discipline,
          sequenceOrder: Number(newTestForm.sequenceOrder) || 1,
          prerequisiteTestId: newTestForm.prerequisiteTestId
            ? Number(newTestForm.prerequisiteTestId)
            : null,
          triggersEnergized: newTestForm.triggersEnergized,
          witnessName: newTestForm.witnessName,
          witnessOrg: newTestForm.witnessOrg,
          checklistSteps: steps,
        },
      });
      onToast('success', 'Test Pack Created', `${created.testCode} added to domino chain.`);
      setDrawerOpen(false);
      setNewTestForm((prev) => ({ ...prev, testCode: '', testName: '' }));
      setSelectedTestId(created.id);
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
            Engine 3: Testing &amp; Commissioning (Domino Chain)
          </h2>
          <p className="text-xs text-slate-500">
            Prerequisite-locked test sequences, witness verification checklists, snag-to-retest loop, and live zone energization interlocks.
          </p>
        </div>

        <button
          onClick={() => setDrawerOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New Test Pack
        </button>
      </div>

      {/* Live ENERGIZED Hazard Interlock Banner */}
      {energizedZones.length > 0 && (
        <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 flex items-start gap-3 text-amber-950">
          <Zap className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 animate-pulse" />
          <div className="text-xs">
            <div className="font-bold">
              LIVE ENERGIZED INTERLOCK ACTIVE ({energizedZones.map((z) => z.zoneCode).join(', ')})
            </div>
            <p className="mt-0.5 text-amber-900">
              High-voltage or live commissioning is underway. Engine 4 (Control-Room PTW) is automatically blocking new room access permits in these zones until testing completes.
            </p>
          </div>
        </div>
      )}

      {/* Zone-Grouped Domino Sequence Stepper */}
      <div className="space-y-3">
        {groupedByZone.map((group) => (
          <div
            key={group.zoneId}
            className="rounded-xl bg-white border border-slate-200 p-4 shadow-xs space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-900">{group.zoneCode}</span>
                  <span className="text-xs font-semibold text-slate-700">{group.zoneName}</span>
                  <span className="text-[11px] text-slate-400">
                    ({group.levelName} &bull; {group.roomNo})
                  </span>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  group.zoneHazardState === 'ENERGIZED'
                    ? 'bg-amber-100 text-amber-900 border-amber-400'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                {group.zoneHazardState === 'ENERGIZED' && <Zap className="w-3 h-3" />}
                {group.zoneHazardState}
              </span>
            </div>

            {/* Horizontal Domino Chain */}
            <div className="flex flex-wrap items-center gap-2">
              {group.items.map((t, idx) => {
                const isSelected = selectedTest?.id === t.id;
                const verifiedCount = (t.checklistItems || []).filter((c) => c.isVerified).length;
                const totalCount = (t.checklistItems || []).length;

                return (
                  <div key={t.id} className="flex items-center gap-2">
                    {idx > 0 && <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />}
                    <button
                      onClick={() => setSelectedTestId(t.id)}
                      className={`text-left rounded-xl border px-3.5 py-2.5 min-w-56 transition cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50/70 border-blue-500 ring-1 ring-blue-500/30'
                          : 'bg-slate-50/60 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900">
                          #{t.sequenceOrder} {t.testCode}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${statusBadge(
                            t.status
                          )}`}
                        >
                          {t.status === 'LOCKED' && <Lock className="w-2.5 h-2.5" />}
                          {t.status}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-slate-800 mt-1 line-clamp-1">
                        {t.testName}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[10px] text-slate-500">
                        <span className="font-semibold text-slate-600">{t.discipline}</span>
                        <span>&bull; Checklist {verifiedCount}/{totalCount}</span>
                        {t.openSnagCount > 0 && (
                          <span className="text-rose-600 font-bold">&bull; {t.openSnagCount} Open Snag</span>
                        )}
                        {t.triggersEnergized && (
                          <span className="inline-flex items-center gap-0.5 text-amber-700 font-bold">
                            <Zap className="w-2.5 h-2.5" /> HV/Energize
                          </span>
                        )}
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Selected Test Pack Detail Workspace */}
      {selectedTest && (
        <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-xs space-y-5">
          {/* Top Bar */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-bold text-slate-900">
                  {selectedTest.testCode}
                </span>
                <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${statusBadge(selectedTest.status)}`}>
                  {selectedTest.status}
                </span>
                {selectedTest.triggersEnergized && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-300">
                    <Zap className="w-3 h-3" /> TRIGGERS ZONE ENERGIZED
                  </span>
                )}
                {selectedTest.retestCount > 0 && (
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                    Retest #{selectedTest.retestCount}
                  </span>
                )}
              </div>
              <h3 className="text-sm font-bold text-slate-900">{selectedTest.testName}</h3>
              <p className="text-xs text-slate-500">
                Zone: <b>{selectedTest.zoneCode}</b> ({selectedTest.roomNo}) &bull; Witness:{' '}
                <b>{selectedTest.witnessName || 'Unassigned'}</b>
                {selectedTest.witnessOrg ? ` (${selectedTest.witnessOrg})` : ''}
                {selectedTest.prerequisiteTestCode
                  ? ` • Prerequisite: ${selectedTest.prerequisiteTestCode} (${selectedTest.prerequisiteStatus})`
                  : ''}
              </p>
              {selectedTest.testNotes && (
                <p className="text-xs text-slate-600 italic mt-1">Notes: {selectedTest.testNotes}</p>
              )}
            </div>

            {/* Execution Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {(selectedTest.status === 'READY' || selectedTest.status === 'LOCKED') && (
                <button
                  onClick={() => handleStart(selectedTest.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Start Test
                </button>
              )}
              {selectedTest.status === 'IN_PROGRESS' && (
                <>
                  <button
                    onClick={() => handleComplete(selectedTest.id, 'PASSED')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Mark PASSED
                  </button>
                  <button
                    onClick={() => handleComplete(selectedTest.id, 'FAILED')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Mark FAILED
                  </button>
                </>
              )}
              {selectedTest.status === 'FAILED' && (
                <button
                  onClick={() => handleRetest(selectedTest.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Queue Retest
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Witness & Verification Checklist */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  Witness &amp; Verification Checklist
                </h4>
                <span className="text-[11px] text-slate-500">All mandatory steps required to PASS</span>
              </div>

              <div className="divide-y divide-slate-200 bg-white rounded-lg border border-slate-200 px-3">
                {(selectedTest.checklistItems || []).map((item) => {
                  const locked = selectedTest.status === 'PASSED';
                  return (
                    <div
                      key={item.id}
                      onClick={() => !locked && handleToggleChecklist(selectedTest.id, item)}
                      className={`py-2.5 flex items-start gap-2.5 ${
                        locked ? 'opacity-75' : 'cursor-pointer hover:bg-slate-50'
                      }`}
                    >
                      {item.isVerified ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div
                          className={`text-xs font-medium ${
                            item.isVerified ? 'text-slate-500 line-through' : 'text-slate-900'
                          }`}
                        >
                          {item.stepLabel}
                          {item.isMandatory && (
                            <span className="ml-1.5 text-[10px] font-semibold text-rose-600">*Mandatory</span>
                          )}
                        </div>
                        {item.remarks && (
                          <div className="text-[11px] text-slate-500 mt-0.5">{item.remarks}</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Snag-to-Retest Loop */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Commissioning Snags ({(selectedTest.snags || []).length})
                </h4>
                <span className="text-[11px] text-slate-500">CRITICAL snags auto-fail active tests</span>
              </div>

              <form onSubmit={(e) => handleLogSnag(e, selectedTest.id)} className="flex flex-col sm:flex-row gap-2">
                <input
                  required
                  placeholder="Log commissioning snag..."
                  value={snagForm.description}
                  onChange={(e) => setSnagForm({ ...snagForm, description: e.target.value })}
                  className="flex-1 rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
                <select
                  value={snagForm.severity}
                  onChange={(e) => setSnagForm({ ...snagForm, severity: e.target.value })}
                  className="rounded-lg bg-white border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                >
                  <option value="MINOR">MINOR</option>
                  <option value="MAJOR">MAJOR</option>
                  <option value="CRITICAL">CRITICAL</option>
                </select>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Log Snag
                </button>
              </form>

              <div className="space-y-2">
                {(selectedTest.snags || []).length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">No snags logged on this test pack.</p>
                ) : (
                  (selectedTest.snags || []).map((s) => (
                    <div key={s.id} className="rounded-lg bg-white border border-slate-200 p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs text-slate-900 font-medium">{s.description}</div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${snagBadge(s.severity)}`}>
                            {s.severity}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                            {s.status}
                          </span>
                        </div>
                      </div>

                      {s.rectificationNotes && (
                        <div className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2.5 py-1.5">
                          <b>Rectification:</b> {s.rectificationNotes}
                        </div>
                      )}

                      {rectifyingSnagId === s.id ? (
                        <form onSubmit={(e) => handleRectifySnag(e, selectedTest.id, s.id)} className="flex gap-2">
                          <input
                            required
                            placeholder="Enter rectification action taken..."
                            value={rectifyNotes}
                            onChange={(e) => setRectifyNotes(e.target.value)}
                            className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                          />
                          <button
                            type="submit"
                            className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setRectifyingSnagId(null)}
                            className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center gap-2">
                          {s.status === 'OPEN' && (
                            <button
                              onClick={() => {
                                setRectifyingSnagId(s.id);
                                setRectifyNotes('');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-[11px] font-semibold cursor-pointer"
                            >
                              <Wrench className="w-3 h-3" /> Rectify
                            </button>
                          )}
                          {s.status !== 'CLOSED' && (
                            <button
                              onClick={() => handleCloseSnag(selectedTest.id, s.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Close Snag
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* + New Test Pack Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">New T&amp;C Test Pack</h3>
                <p className="text-xs text-slate-500">Add a commissioning step to the zone domino chain.</p>
              </div>
              <button onClick={() => setDrawerOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTest} className="p-5 space-y-3.5 overflow-y-auto flex-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Test Code *</label>
                  <input
                    required
                    placeholder="e.g. TC-Z05-FAN-01"
                    value={newTestForm.testCode}
                    onChange={(e) => setNewTestForm({ ...newTestForm, testCode: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Sequence Order</label>
                  <input
                    type="number"
                    min={1}
                    value={newTestForm.sequenceOrder}
                    onChange={(e) => setNewTestForm({ ...newTestForm, sequenceOrder: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Zone *</label>
                <select
                  value={newTestForm.zoneId}
                  onChange={(e) => setNewTestForm({ ...newTestForm, zoneId: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.zoneCode} — {z.zoneName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Test Name *</label>
                <input
                  required
                  placeholder="Tunnel Jet Fan High-Speed Run Test"
                  value={newTestForm.testName}
                  onChange={(e) => setNewTestForm({ ...newTestForm, testName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Discipline</label>
                  <select
                    value={newTestForm.discipline}
                    onChange={(e) => setNewTestForm({ ...newTestForm, discipline: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  >
                    {DISCIPLINES.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Prerequisite Test</label>
                  <select
                    value={newTestForm.prerequisiteTestId}
                    onChange={(e) => setNewTestForm({ ...newTestForm, prerequisiteTestId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  >
                    <option value="">None (Starts READY)</option>
                    {tests.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.testCode} ({t.status})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Witness Name</label>
                  <input
                    value={newTestForm.witnessName}
                    onChange={(e) => setNewTestForm({ ...newTestForm, witnessName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Witness Org</label>
                  <input
                    value={newTestForm.witnessOrg}
                    onChange={(e) => setNewTestForm({ ...newTestForm, witnessOrg: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newTestForm.triggersEnergized}
                  onChange={(e) => setNewTestForm({ ...newTestForm, triggersEnergized: e.target.checked })}
                />
                Triggers Zone ENERGIZED Hazard Interlock (blocks Engine 4 PTW)
              </label>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mandatory Verification Steps (one per line)
                </label>
                <textarea
                  rows={4}
                  value={newTestForm.checklistText}
                  onChange={(e) => setNewTestForm({ ...newTestForm, checklistText: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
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
                  Create Test Pack
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
