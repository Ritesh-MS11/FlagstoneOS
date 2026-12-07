import { useEffect, useState } from 'react';
import { Lock, RotateCcw, Plus, CheckCircle2, Ban } from 'lucide-react';
import { apiRequest } from '../api/client';
import OverrideModal from './OverrideModal';

export default function MeetingPanel({ meetings, zones, activeUserId, onRefresh, onToast }) {
  const [selectedMeetingId, setSelectedMeetingId] = useState(meetings[0]?.id || null);
  const [actions, setActions] = useState([]);
  const [voidTarget, setVoidTarget] = useState(null);

  const [newMeeting, setNewMeeting] = useState({
    meetingCode: '',
    title: '',
    meetingDate: new Date().toISOString().slice(0, 10),
  });

  const [newAction, setNewAction] = useState({
    zoneId: zones[0]?.id || 1,
    title: '',
    dueDate: new Date().toISOString().slice(0, 10),
    isGateBlocker: false,
  });

  const selectedMeeting = meetings.find((m) => m.id === selectedMeetingId) || meetings[0];

  const loadActions = async (meetingId) => {
    if (!meetingId) return;
    try {
      const data = await apiRequest(`/meetings/${meetingId}/actions`);
      setActions(data || []);
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  useEffect(() => {
    if (selectedMeeting?.id) {
      loadActions(selectedMeeting.id);
    }
  }, [selectedMeeting?.id, meetings]);

  const handleCreateMeeting = async (e) => {
    e.preventDefault();
    try {
      const created = await apiRequest('/meetings', {
        method: 'POST',
        userId: activeUserId,
        body: newMeeting,
      });
      onToast('success', 'Meeting Created', `${created.meetingCode} created.`);
      setNewMeeting({ meetingCode: '', title: '', meetingDate: new Date().toISOString().slice(0, 10) });
      setSelectedMeetingId(created.id);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleAddAction = async (e) => {
    e.preventDefault();
    if (!selectedMeeting) return;
    try {
      const created = await apiRequest(`/meetings/${selectedMeeting.id}/actions`, {
        method: 'POST',
        userId: activeUserId,
        body: {
          zoneId: Number(newAction.zoneId),
          title: newAction.title,
          description: '',
          ownerUserId: activeUserId,
          dueDate: newAction.dueDate,
          isGateBlocker: newAction.isGateBlocker,
        },
      });
      onToast('success', 'Action Created', `Permanent ID ${created.persistentCode} assigned.`);
      setNewAction({ ...newAction, title: '', isGateBlocker: false });
      onRefresh();
      loadActions(selectedMeeting.id);
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleLockAction = async (endpoint, label) => {
    try {
      await apiRequest(`/meetings/${selectedMeeting.id}/${endpoint}`, {
        method: 'POST',
        userId: activeUserId,
      });
      onToast('success', 'Meeting Updated', label);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleCloseAction = async (actionId) => {
    try {
      await apiRequest(`/actions/${actionId}/close`, {
        method: 'PATCH',
        userId: activeUserId,
        body: { proofNotes: 'Verified & closed in Command Center' },
      });
      onToast('success', 'Action Closed', `Action #${actionId} closed.`);
      onRefresh();
      loadActions(selectedMeeting.id);
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleVoidAction = async ({ justification }) => {
    try {
      await apiRequest(`/actions/${voidTarget.id}/void`, {
        method: 'PATCH',
        userId: activeUserId,
        body: { justification },
      });
      onToast('success', 'Action Voided', `${voidTarget.persistentCode} marked VOID.`);
      setVoidTarget(null);
      onRefresh();
      loadActions(selectedMeeting.id);
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div className="space-y-4">
        <form onSubmit={handleCreateMeeting} className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-2.5">
          <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5 text-amber-400" /> New Meeting
          </div>
          <input
            required
            placeholder="Code (e.g. WPM-2026-50)"
            value={newMeeting.meetingCode}
            onChange={(e) => setNewMeeting({ ...newMeeting, meetingCode: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
          />
          <input
            required
            placeholder="Meeting Title"
            value={newMeeting.title}
            onChange={(e) => setNewMeeting({ ...newMeeting, title: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
          />
          <input
            type="date"
            required
            value={newMeeting.meetingDate}
            onChange={(e) => setNewMeeting({ ...newMeeting, meetingDate: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
          />
          <button
            type="submit"
            className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
          >
            Create Meeting
          </button>
        </form>

        <div className="space-y-2">
          {meetings.map((m) => (
            <div
              key={m.id}
              onClick={() => setSelectedMeetingId(m.id)}
              className={`rounded-xl border p-3 cursor-pointer transition ${
                selectedMeeting?.id === m.id
                  ? 'bg-slate-800/90 border-amber-500/60'
                  : 'bg-slate-900 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-slate-100">{m.meetingCode}</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-950 text-slate-300 border border-slate-700">
                  {m.status}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">{m.title}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">{m.meetingDate}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-2 space-y-4">
        {selectedMeeting && (
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-mono text-sm font-bold text-slate-100">
                {selectedMeeting.meetingCode} — {selectedMeeting.status}
              </div>
              {selectedMeeting.status === 'GRACE_WINDOW' && selectedMeeting.graceExpiresAt && (
                <p className="text-xs text-amber-400 mt-0.5">
                  Grace Window active until {new Date(selectedMeeting.graceExpiresAt).toLocaleTimeString()}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {selectedMeeting.status === 'DRAFT' && (
                <button
                  onClick={() => handleLockAction('lock', 'Lock sequence initiated')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" /> Start Lock
                </button>
              )}
              {selectedMeeting.status === 'GRACE_WINDOW' && (
                <>
                  <button
                    onClick={() => handleLockAction('abort-lock', 'Lock aborted back to DRAFT')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Abort Lock
                  </button>
                  <button
                    onClick={() => handleLockAction('finalize-lock', 'Meeting permanently LOCKED')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" /> Finalize Lock Now
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleAddAction} className="rounded-xl bg-slate-900 border border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">Action Title</label>
            <input
              required
              disabled={selectedMeeting?.status !== 'DRAFT'}
              placeholder="New action item..."
              value={newAction.title}
              onChange={(e) => setNewAction({ ...newAction, title: e.target.value })}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 disabled:opacity-50"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Zone</label>
            <select
              disabled={selectedMeeting?.status !== 'DRAFT'}
              value={newAction.zoneId}
              onChange={(e) => setNewAction({ ...newAction, zoneId: Number(e.target.value) })}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 disabled:opacity-50"
            >
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.zoneCode}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Due Date</label>
            <input
              type="date"
              required
              disabled={selectedMeeting?.status !== 'DRAFT'}
              value={newAction.dueDate}
              onChange={(e) => setNewAction({ ...newAction, dueDate: e.target.value })}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 disabled:opacity-50"
            />
          </div>
          <label className="sm:col-span-3 flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              disabled={selectedMeeting?.status !== 'DRAFT'}
              checked={newAction.isGateBlocker}
              onChange={(e) => setNewAction({ ...newAction, isGateBlocker: e.target.checked })}
            />
            Mark as Engine 1 Gate Blocker (auto-blocks zone handover)
          </label>
          <button
            type="submit"
            disabled={selectedMeeting?.status !== 'DRAFT'}
            className="py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            + Add Action
          </button>
        </form>

        <div className="space-y-2">
          {actions.map((a) => (
            <div key={a.id} className="rounded-xl bg-slate-900 border border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-950 text-amber-400 border border-slate-700">
                    {a.persistentCode}
                  </span>
                  <span className="text-xs font-medium text-slate-100">{a.title}</span>
                  {a.isGateBlocker && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/40">
                      GATE BLOCKER
                    </span>
                  )}
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300">
                    Carry: {a.carryCount}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300">
                    {a.status}
                  </span>
                </div>
              </div>

              {a.status !== 'CLOSED' && a.status !== 'VOID' && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleCloseAction(a.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Close
                  </button>
                  <button
                    onClick={() => setVoidTarget(a)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-medium cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" /> Void
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <OverrideModal
        isOpen={!!voidTarget}
        title="Engine 2: Tier 4+ Void Action Item"
        description={voidTarget ? `Void ${voidTarget.persistentCode} (${voidTarget.title}) as a post-lock corrigendum.` : ''}
        onClose={() => setVoidTarget(null)}
        onConfirm={handleVoidAction}
      />
    </div>
  );
}
