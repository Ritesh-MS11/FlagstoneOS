import { useMemo, useState } from 'react';
import { Download, Search, ShieldCheck, Sliders } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { can } from '../config/permissions';

export default function GovernancePanel({ toggles, auditLog, activeUserId, onRefresh, onToast }) {
  const { user } = useAuth();
  const canModifyAutomation = can(user, 'manage:automation');
  const [engineFilter, setEngineFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const handleToggle = async (toggle) => {
    try {
      await apiRequest(`/toggles/${toggle.toggleKey}`, {
        method: 'PATCH',
        userId: activeUserId,
        body: { enabled: !toggle.isEnabled },
      });
      onToast('success', 'Rule Updated', `${toggle.toggleKey} set to ${!toggle.isEnabled ? 'ON' : 'OFF'}.`);
      onRefresh();
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const filteredAudit = useMemo(() => {
    return auditLog.filter((a) => {
      if (engineFilter !== 'ALL' && a.engineName !== engineFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${a.actionType} ${a.entityType} ${a.justification || ''} ${a.engineName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [auditLog, engineFilter, searchQuery]);

  const handleExportAuditCsv = () => {
    const header = 'Timestamp,Engine,Action,Entity,Actor User ID,Actor Tier,Justification\n';
    const rows = filteredAudit
      .map((a) =>
        [
          new Date(a.createdAt).toISOString(),
          a.engineName,
          a.actionType,
          `${a.entityType} #${a.entityId}`,
          a.actorUserId ?? '',
          a.actorTier,
          `"${String(a.justification || '').replace(/"/g, '""')}"`,
        ].join(',')
      )
      .join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `FlagstoneOS_Governance_Audit_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Automation Rules Matrix */}
      <div className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-600" />
            Automation Rules Matrix (Opt-In / Manual Control)
          </h2>
          <p className="text-xs text-slate-500">
            {canModifyAutomation
              ? 'Project Directors can switch any automated interlock rule ON or OFF in real time. All changes are logged below.'
              : 'Requires Project Director authority to modify automation toggles. All changes are logged below.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {toggles.map((t) => (
            <div
              key={t.toggleKey}
              className="rounded-xl bg-white border border-slate-200 p-4 shadow-xs flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-900">{t.toggleKey}</span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                    {t.engineName}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{t.description}</p>
              </div>

              <button
                onClick={() => handleToggle(t)}
                disabled={!canModifyAutomation}
                title={
                  canModifyAutomation
                    ? 'Toggle automation rule'
                    : 'Requires Project Director authority to modify automation toggles'
                }
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold shrink-0 transition border ${
                  !canModifyAutomation
                    ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                    : t.isEnabled
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 cursor-pointer'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-300 cursor-pointer'
                }`}
              >
                {t.isEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Immutable Governance Audit Trail */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Immutable Governance Audit Trail ({filteredAudit.length} Events)
            </h2>
            <p className="text-xs text-slate-500">
              Newest-first append-only ledger of all approvals, locks, revocations, and manual authority overrides.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                placeholder="Filter actions or justification..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-slate-800 focus:outline-none focus:border-blue-600"
              />
            </div>

            <select
              value={engineFilter}
              onChange={(e) => setEngineFilter(e.target.value)}
              className="rounded-lg bg-white border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="ALL">All Engines</option>
              <option value="ENGINE_1">ENGINE_1</option>
              <option value="ENGINE_2">ENGINE_2</option>
              <option value="ENGINE_3">ENGINE_3</option>
              <option value="ENGINE_4">ENGINE_4</option>
            </select>

            <button
              onClick={handleExportAuditCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="border-b border-slate-200 text-slate-600 bg-slate-50 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                <th className="px-4 py-2.5 font-semibold">Engine</th>
                <th className="px-4 py-2.5 font-semibold">Action</th>
                <th className="px-4 py-2.5 font-semibold">Entity</th>
                <th className="px-4 py-2.5 font-semibold">Actor</th>
                <th className="px-4 py-2.5 font-semibold">Justification / Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredAudit.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap font-mono text-[11px]">
                    {new Date(a.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                      {a.engineName}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono font-bold text-blue-700 whitespace-nowrap">
                    {a.actionType}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                    {a.entityType} #{a.entityId}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                    {a.actorName || a.actorEmail ? (
                      <div>
                        <div className="font-medium text-slate-900">{a.actorName || a.actorEmail}</div>
                        <div className="text-[11px] text-slate-500">
                          {a.actorEmail && a.actorName ? `${a.actorEmail} • ` : ''}
                          {a.actorRole}
                        </div>
                      </div>
                    ) : (
                      <span>User #{a.actorUserId} (Legacy Tier {a.actorTier})</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{a.justification || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
