import { useState } from 'react';
import { Check, ShieldAlert, ArrowRight } from 'lucide-react';
import { apiRequest } from '../api/client';
import OverrideModal from './OverrideModal';

export default function HandoverPanel({ handovers, zones, activeUserId, onRefresh, onToast }) {
  const [overrideTarget, setOverrideTarget] = useState(null);

  const zoneMap = Object.fromEntries(zones.map((z) => [z.id, z]));

  const handleApprove = async (id) => {
    try {
      await apiRequest(`/handovers/${id}/approve`, {
        method: 'POST',
        userId: activeUserId,
        body: { proofNotes: 'Approved via Command Center' },
      });
      onToast('success', 'Handover Approved', `Handover #${id} approved and custody transferred.`);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
      onRefresh();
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Engine 1: Room & Zone Handovers (Digital Passport)
          </h2>
          <p className="text-xs text-slate-400">
            Tracks discipline custody transfers, delay attribution, and Engine 2 gate-blocker locks.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {handovers.map((h) => {
          const zone = zoneMap[h.zoneId];
          const isFinal = h.status === 'APPROVED' || h.status === 'OVERRIDDEN';
          const isZoneBlocked = zone?.handoverStatus === 'BLOCKED';

          return (
            <div
              key={h.id}
              className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-amber-400">
                    {zone ? zone.zoneCode : `Zone #${h.zoneId}`}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-200">
                    {h.fromDiscipline} <ArrowRight className="w-3 h-3 text-slate-500" /> {h.toDiscipline}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                    {h.status}
                  </span>
                  {isZoneBlocked && !isFinal && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/40">
                      GATE BLOCKED
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  Target: {h.targetHandoverDate} | Delay: {h.delayDays}d
                  {h.delayAttributedTo ? ` (${h.delayAttributedTo})` : ''}
                </p>
                {h.proofNotes && <p className="text-xs text-slate-300">{h.proofNotes}</p>}
              </div>

              {!isFinal && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleApprove(h.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve Handover
                  </button>
                  <button
                    onClick={() => setOverrideTarget(h)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-semibold text-amber-300 cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Override Gate
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <OverrideModal
        isOpen={!!overrideTarget}
        title="Engine 1: Tier 4+ Handover Override"
        description={
          overrideTarget
            ? `Bypass gate-blockers and force custody transfer to ${overrideTarget.toDiscipline}.`
            : ''
        }
        showWaiveDelay={true}
        onClose={() => setOverrideTarget(null)}
        onConfirm={handleOverride}
      />
    </div>
  );
}
