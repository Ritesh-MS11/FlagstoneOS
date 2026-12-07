import { useState } from 'react';
import { Check, ShieldAlert, Play, Square, Plus } from 'lucide-react';
import { apiRequest } from '../api/client';
import OverrideModal from './OverrideModal';

export default function PermitPanel({ permits, zones, activeUserId, onRefresh, onToast }) {
  const [overrideTarget, setOverrideTarget] = useState(null);
  const [form, setForm] = useState({
    zoneId: zones[0]?.id || 2,
    contractorOrg: '',
    workSummary: '',
    requiresPowerIsolation: false,
  });

  const zoneMap = Object.fromEntries(zones.map((z) => [z.id, z]));

  const handleRequestPermit = async (e) => {
    e.preventDefault();
    const now = new Date();
    const start = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
    const end = new Date(now.getTime() + 5 * 60 * 60 * 1000).toISOString();
    try {
      const created = await apiRequest('/permits', {
        method: 'POST',
        userId: activeUserId,
        body: {
          zoneId: Number(form.zoneId),
          contractorOrg: form.contractorOrg,
          workSummary: form.workSummary,
          windowStart: start,
          windowEnd: end,
          requiresPowerIsolation: form.requiresPowerIsolation,
        },
      });
      onToast('success', 'Permit Requested', `${created.permitCode} created.`);
      setForm({ ...form, contractorOrg: '', workSummary: '', requiresPowerIsolation: false });
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleAction = async (id, action, label) => {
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
      onToast('success', 'Permit Overridden', `${overrideTarget.permitCode} approved via Tier 4+ override.`);
      setOverrideTarget(null);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-100">
          Engine 4: Corridor Access & Work Permits (PTW)
        </h2>
        <p className="text-xs text-slate-400">
          Spatial-temporal permit scheduler with live Engine 3 hazard-state conflict blocking.
        </p>
      </div>

      <form onSubmit={handleRequestPermit} className="rounded-xl bg-slate-900 border border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Zone</label>
          <select
            value={form.zoneId}
            onChange={(e) => setForm({ ...form, zoneId: Number(e.target.value) })}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
          >
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.zoneCode}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Contractor Org</label>
          <input
            required
            placeholder="e.g. VoltFlow MEP"
            value={form.contractorOrg}
            onChange={(e) => setForm({ ...form, contractorOrg: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] text-slate-400 mb-1">Work Summary</label>
          <input
            required
            placeholder="Describe work..."
            value={form.workSummary}
            onChange={(e) => setForm({ ...form, workSummary: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
          />
        </div>
        <label className="sm:col-span-3 flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={form.requiresPowerIsolation}
            onChange={(e) => setForm({ ...form, requiresPowerIsolation: e.target.checked })}
          />
          Requires Power Isolation
        </label>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Request Permit
        </button>
      </form>

      <div className="space-y-3">
        {permits.map((p) => {
          const zone = zoneMap[p.zoneId];
          return (
            <div key={p.id} className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-2.5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-amber-400">{p.permitCode}</span>
                    <span className="text-xs font-semibold text-slate-100">{p.contractorOrg}</span>
                    <span className="text-xs text-slate-400">
                      ({zone ? zone.zoneCode : `Zone #${p.zoneId}`})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                        p.status === 'CONFLICT_BLOCKED'
                          ? 'bg-rose-500/15 text-rose-400 border-rose-500/40'
                          : p.status === 'APPROVED' || p.status === 'ACTIVE'
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">{p.workSummary}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {(p.status === 'REQUESTED' || p.status === 'CONFLICT_BLOCKED') && (
                    <>
                      <button
                        onClick={() => handleAction(p.id, 'approve', `${p.permitCode} approved.`)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        onClick={() => setOverrideTarget(p)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-semibold text-amber-300 cursor-pointer"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" /> Override Conflict
                      </button>
                    </>
                  )}
                  {p.status === 'APPROVED' && (
                    <button
                      onClick={() => handleAction(p.id, 'activate', `${p.permitCode} is now ACTIVE.`)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" /> Activate
                    </button>
                  )}
                  {(p.status === 'APPROVED' || p.status === 'ACTIVE') && (
                    <button
                      onClick={() => handleAction(p.id, 'close', `${p.permitCode} closed.`)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5" /> Close
                    </button>
                  )}
                </div>
              </div>

              {p.conflictReason && (
                <div className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-3 py-2 text-xs text-rose-200">
                  {p.conflictReason}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <OverrideModal
        isOpen={!!overrideTarget}
        title="Engine 4: Tier 4+ Permit Conflict Override"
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
