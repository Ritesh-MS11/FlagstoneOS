import { apiRequest } from '../api/client';

export default function GovernancePanel({ toggles, auditLog, activeUserId, onRefresh, onToast }) {
  const handleToggle = async (toggle) => {
    try {
      await apiRequest(`/toggles/${toggle.toggleKey}`, {
        method: 'PATCH',
        userId: activeUserId,
        body: { enabled: !toggle.isEnabled },
      });
      onToast('success', 'Toggle Updated', `${toggle.toggleKey} set to ${!toggle.isEnabled}`);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Live Automation Toggles (Opt-In / Manual Control)
          </h2>
          <p className="text-xs text-slate-400">
            Tier 4+ leads can switch any automated interlock rule ON or OFF in real time.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {toggles.map((t) => (
            <div
              key={t.toggleKey}
              className="rounded-xl bg-slate-900 border border-slate-800 p-3.5 flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-amber-400">{t.toggleKey}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                    {t.engineName}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{t.description}</p>
              </div>

              <button
                onClick={() => handleToggle(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer transition ${
                  t.isEnabled
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                }`}
              >
                {t.isEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Immutable Governance Audit Trail ({auditLog.length} Events)
          </h2>
          <p className="text-xs text-slate-400">
            Newest-first ledger of all approvals, locks, escalations, and Tier 4+ manual overrides.
          </p>
        </div>

        <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400 bg-slate-950/60">
              <tr>
                <th className="px-4 py-2.5 font-medium">Timestamp</th>
                <th className="px-4 py-2.5 font-medium">Engine</th>
                <th className="px-4 py-2.5 font-medium">Action</th>
                <th className="px-4 py-2.5 font-medium">Entity</th>
                <th className="px-4 py-2.5 font-medium">Actor</th>
                <th className="px-4 py-2.5 font-medium">Justification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {auditLog.map((a) => (
                <tr key={a.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-2.5 text-slate-400 whitespace-nowrap">
                    {new Date(a.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300">
                      {a.engineName}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-amber-400">{a.actionType}</td>
                  <td className="px-4 py-2.5 text-slate-300">
                    {a.entityType} #{a.entityId}
                  </td>
                  <td className="px-4 py-2.5 text-slate-300">
                    User #{a.actorUserId} (Tier {a.actorTier})
                  </td>
                  <td className="px-4 py-2.5 text-slate-300">{a.justification || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
