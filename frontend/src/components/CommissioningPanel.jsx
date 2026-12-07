import { useState } from 'react';
import { Play, CheckCircle2, XCircle, Zap, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../api/client';

export default function CommissioningPanel({ tests, zones, activeUserId, onRefresh, onToast }) {
  const [snagsByTest, setSnagsByTest] = useState({});
  const [openSnagTestId, setOpenSnagTestId] = useState(null);
  const [snagForm, setSnagForm] = useState({ description: '', severity: 'CRITICAL' });

  const zoneMap = Object.fromEntries(zones.map((z) => [z.id, z]));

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
        body: { result, notes: `Completed as ${result} in Command Center` },
      });
      onToast('success', `Test ${result}`, `Test #${id} marked ${result}.`);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const toggleSnags = async (testId) => {
    if (openSnagTestId === testId) {
      setOpenSnagTestId(null);
      return;
    }
    setOpenSnagTestId(testId);
    try {
      const data = await apiRequest(`/tc/tests/${testId}/snags`);
      setSnagsByTest((prev) => ({ ...prev, [testId]: data || [] }));
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleLogSnag = async (e, testId) => {
    e.preventDefault();
    try {
      const created = await apiRequest(`/tc/tests/${testId}/snags`, {
        method: 'POST',
        userId: activeUserId,
        body: snagForm,
      });
      onToast(
        'success',
        'Snag Logged',
        created.escalatedActionId
          ? `CRITICAL snag escalated to Action #${created.escalatedActionId}`
          : 'Snag recorded.'
      );
      setSnagForm({ description: '', severity: 'CRITICAL' });
      const data = await apiRequest(`/tc/tests/${testId}/snags`);
      setSnagsByTest((prev) => ({ ...prev, [testId]: data || [] }));
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-100">
          Engine 3: Testing & Commissioning (Domino Chain)
        </h2>
        <p className="text-xs text-slate-400">
          Prerequisite-locked test packs, live zone energization, and automatic critical snag escalation.
        </p>
      </div>

      <div className="space-y-3">
        {tests.map((t) => {
          const zone = zoneMap[t.zoneId];
          const snags = snagsByTest[t.id] || [];
          const isOpen = openSnagTestId === t.id;

          return (
            <div key={t.id} className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-amber-400">{t.testCode}</span>
                    <span className="text-xs font-semibold text-slate-100">{t.testName}</span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                      {t.status}
                    </span>
                    {t.triggersEnergized && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/40">
                        <Zap className="w-3 h-3" /> TRIGGERS ENERGIZED
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    Zone: {zone ? zone.zoneCode : `#${t.zoneId}`}
                    {t.prerequisiteTestId ? ` | Prerequisite: Test #${t.prerequisiteTestId}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {(t.status === 'READY' || t.status === 'LOCKED' || t.status === 'FAILED') && (
                    <button
                      onClick={() => handleStart(t.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" /> Start Test
                    </button>
                  )}
                  {t.status === 'IN_PROGRESS' && (
                    <>
                      <button
                        onClick={() => handleComplete(t.id, 'PASSED')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Pass
                      </button>
                      <button
                        onClick={() => handleComplete(t.id, 'FAILED')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Fail
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => toggleSnags(t.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> Snags
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="border-t border-slate-800 pt-3 space-y-3">
                  <form onSubmit={(e) => handleLogSnag(e, t.id)} className="flex flex-col sm:flex-row gap-2">
                    <input
                      required
                      placeholder="Describe snag..."
                      value={snagForm.description}
                      onChange={(e) => setSnagForm({ ...snagForm, description: e.target.value })}
                      className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
                    />
                    <select
                      value={snagForm.severity}
                      onChange={(e) => setSnagForm({ ...snagForm, severity: e.target.value })}
                      className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
                    >
                      <option value="MINOR">MINOR</option>
                      <option value="MAJOR">MAJOR</option>
                      <option value="CRITICAL">CRITICAL</option>
                    </select>
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      Log Snag
                    </button>
                  </form>

                  {snags.length > 0 && (
                    <div className="space-y-1.5">
                      {snags.map((s) => (
                        <div key={s.id} className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 flex items-center justify-between text-xs">
                          <span className="text-slate-200">{s.description}</span>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                              {s.severity}
                            </span>
                            {s.escalatedActionId && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                Escalated: Action #{s.escalatedActionId}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
