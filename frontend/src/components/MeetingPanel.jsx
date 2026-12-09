import { useEffect, useMemo, useState } from 'react';
import {
  Lock,
  RotateCcw,
  Plus,
  CheckCircle2,
  Ban,
  Calendar,
  List,
  Upload,
  Download,
  Printer,
  AlertTriangle,
  Clock,
  X,
  ArrowDownToLine,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import OverrideModal from './OverrideModal';

const DISCIPLINES = ['CIVIL', 'MEP', 'TVS', 'VAC', 'SYSTEMS', 'HSE', 'GENERAL'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const MEETING_TYPES = ['WEEKLY_PROGRESS', 'INTERFACE', 'SAFETY_REVIEW', 'COMMISSIONING', 'EXECUTIVE'];

function statusBadge(status) {
  switch (status) {
    case 'CLOSED':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'VOID':
      return 'bg-slate-100 text-slate-500 border-slate-200 line-through';
    case 'IN_PROGRESS':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'PENDING_VERIFICATION':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-300';
  }
}

function priorityBadge(priority) {
  switch (priority) {
    case 'CRITICAL':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'HIGH':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'LOW':
      return 'bg-slate-100 text-slate-600 border-slate-200';
    default:
      return 'bg-blue-50 text-blue-700 border-blue-200';
  }
}

function meetingBadge(status) {
  switch (status) {
    case 'LOCKED':
      return 'bg-slate-100 text-slate-700 border-slate-300';
    case 'GRACE_WINDOW':
      return 'bg-amber-50 text-amber-800 border-amber-300';
    default:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
}

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export default function MeetingPanel({ meetings, zones, activeUserId, onRefresh, onToast }) {
  const [selectedMeetingId, setSelectedMeetingId] = useState(meetings[0]?.id || null);
  const [actions, setActions] = useState([]);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'calendar'
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [graceSecondsLeft, setGraceSecondsLeft] = useState(null);

  // Modals & Drawers
  const [voidTarget, setVoidTarget] = useState(null);
  const [newMeetingOpen, setNewMeetingOpen] = useState(false);
  const [newActionOpen, setNewActionOpen] = useState(false);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [carryDrawerOpen, setCarryDrawerOpen] = useState(false);

  // Carryable actions drawer state
  const [carryableActions, setCarryableActions] = useState([]);
  const [selectedCarryIds, setSelectedCarryIds] = useState([]);

  // Bulk import preview state
  const [bulkRows, setBulkRows] = useState([]);
  const [bulkError, setBulkError] = useState('');

  // Forms
  const [newMeeting, setNewMeeting] = useState({
    meetingCode: '',
    title: '',
    meetingDate: new Date().toISOString().slice(0, 10),
    meetingType: 'WEEKLY_PROGRESS',
    location: 'Station Control Room - Level B1',
    chairperson: 'Kavita Rao (Project Lead)',
    attendeesSummary: 'Civil, MEP, TVS/VAC, PMC Supervision',
  });

  const [newAction, setNewAction] = useState({
    agendaRef: '1.1',
    discipline: 'MEP',
    zoneId: zones[0]?.id || '',
    locationRef: '',
    title: '',
    description: '',
    responsibleOrg: 'VoltFlow MEP',
    actionOwnerName: '',
    dueDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    priority: 'HIGH',
  });

  const selectedMeeting = meetings.find((m) => m.id === selectedMeetingId) || meetings[0];
  const isDraft = selectedMeeting?.status === 'DRAFT';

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

  // Live GRACE_WINDOW countdown timer
  useEffect(() => {
    if (selectedMeeting?.status !== 'GRACE_WINDOW' || !selectedMeeting?.graceExpiresAt) {
      setGraceSecondsLeft(null);
      return;
    }
    const updateCountdown = () => {
      const diff = Math.floor((new Date(selectedMeeting.graceExpiresAt).getTime() - Date.now()) / 1000);
      if (diff <= 0) {
        setGraceSecondsLeft(0);
        onRefresh();
      } else {
        setGraceSecondsLeft(diff);
      }
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [selectedMeeting?.status, selectedMeeting?.graceExpiresAt, onRefresh]);

  const chronicCount = useMemo(
    () => actions.filter((a) => a.isChronicAging).length,
    [actions]
  );

  const handleCreateMeeting = async (e) => {
    e.preventDefault();
    try {
      const created = await apiRequest('/meetings', {
        method: 'POST',
        userId: activeUserId,
        body: newMeeting,
      });
      onToast('success', 'Meeting Created', `${created.meetingCode} created in DRAFT.`);
      setNewMeetingOpen(false);
      setNewMeeting((prev) => ({ ...prev, meetingCode: '', title: '' }));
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
          zoneId: newAction.zoneId ? Number(newAction.zoneId) : null,
          agendaRef: newAction.agendaRef,
          discipline: newAction.discipline,
          locationRef: newAction.locationRef || null,
          title: newAction.title,
          description: newAction.description,
          responsibleOrg: newAction.responsibleOrg,
          ownerUserId: activeUserId,
          actionOwnerName: newAction.actionOwnerName || null,
          raisedDate: selectedMeeting.meetingDate,
          dueDate: newAction.dueDate,
          priority: newAction.priority,
          isGateBlocker: false,
        },
      });
      onToast('success', 'Action Added', `Permanent ID ${created.persistentCode} assigned.`);
      setNewActionOpen(false);
      setNewAction((prev) => ({ ...prev, title: '', description: '' }));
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
        body: { proofNotes: 'Verified & closed in Live MoM Register' },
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

  // Manual Import Open Actions Drawer
  const openCarryDrawer = async () => {
    if (!selectedMeeting) return;
    setCarryDrawerOpen(true);
    setSelectedCarryIds([]);
    try {
      const data = await apiRequest(`/meetings/${selectedMeeting.id}/actions/carryable`);
      setCarryableActions(data || []);
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleImportCarryable = async () => {
    if (!selectedMeeting || selectedCarryIds.length === 0) return;
    try {
      await apiRequest(`/meetings/${selectedMeeting.id}/import-actions`, {
        method: 'POST',
        userId: activeUserId,
        body: { actionItemIds: selectedCarryIds },
      });
      onToast('success', 'Actions Imported', `${selectedCarryIds.length} open action(s) carried forward.`);
      setCarryDrawerOpen(false);
      onRefresh();
      loadActions(selectedMeeting.id);
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  // CSV Bulk Import Handlers
  const downloadCsvTemplate = () => {
    const header =
      'Agenda Ref,Discipline,Location Ref,Discussion Point,Action Required,Responsible Org,Action Owner,Target Date (YYYY-MM-DD),Priority\n';
    const sample =
      '"2.1","MEP","B1 - Concourse / RM-B1-11","Finalize earthing test schedule","Submit calibrated megger certificates before witness test","VoltFlow MEP","Priya Nair","2026-12-20","HIGH"\n';
    const blob = new Blob([header + sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'FlagstoneOS_MoM_Import_Template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkError('');
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        setBulkError('CSV file must include a header row and at least one data row.');
        setBulkRows([]);
        return;
      }
      const parsed = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        if (!cols[3]) continue;
        parsed.push({
          zoneId: null,
          agendaRef: cols[0] || `1.${i}`,
          discipline: (cols[1] || 'GENERAL').toUpperCase(),
          locationRef: cols[2] || 'General',
          title: cols[3],
          description: cols[4] || '',
          responsibleOrg: cols[5] || 'PMC Supervision',
          ownerUserId: activeUserId,
          actionOwnerName: cols[6] || '',
          raisedDate: selectedMeeting?.meetingDate || new Date().toISOString().slice(0, 10),
          dueDate: cols[7] || new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
          priority: (cols[8] || 'MEDIUM').toUpperCase(),
          isGateBlocker: false,
        });
      }
      if (parsed.length === 0) {
        setBulkError('No valid rows found. Ensure Discussion Point (column 4) is populated.');
      }
      setBulkRows(parsed);
    };
    reader.readAsText(file);
  };

  const handleConfirmBulkImport = async () => {
    if (!selectedMeeting || bulkRows.length === 0) return;
    try {
      await apiRequest(`/meetings/${selectedMeeting.id}/actions/bulk-import`, {
        method: 'POST',
        userId: activeUserId,
        body: { rows: bulkRows },
      });
      onToast('success', 'Bulk Import Complete', `Imported ${bulkRows.length} action item(s).`);
      setBulkImportOpen(false);
      setBulkRows([]);
      onRefresh();
      loadActions(selectedMeeting.id);
    } catch (err) {
      onToast('error', `${err.status} ${err.error}`, err.message);
    }
  };

  // Official Export Handlers
  const handleExportCsv = () => {
    if (!selectedMeeting) return;
    window.open(`http://localhost:8080/api/meetings/${selectedMeeting.id}/export/csv`, '_blank');
  };

  const handlePrintPdf = () => {
    if (!selectedMeeting) return;
    const win = window.open('', '_blank', 'width=1100,height=800');
    if (!win) return;
    const rowsHtml = actions
      .map(
        (a) => `
      <tr>
        <td><b>${a.persistentCode}</b></td>
        <td>${a.agendaRef || ''}</td>
        <td>${a.discipline || ''}</td>
        <td>${a.locationRef || ''}</td>
        <td><b>${a.title}</b><br/><span style="color:#475569;font-size:11px">${a.description || ''}</span></td>
        <td>${a.responsibleOrg || ''}</td>
        <td>${a.actionOwnerName || ''}</td>
        <td>${a.raisedDate || ''}</td>
        <td>${a.dueDate || ''}</td>
        <td>${a.priority || ''}</td>
        <td style="text-align:center">${a.carryCount ?? 0}</td>
        <td>${a.status}</td>
        <td>${a.proofNotes || ''}</td>
      </tr>`
      )
      .join('');

    win.document.write(`
      <html>
        <head>
          <title>${selectedMeeting.meetingCode} — Official Minutes of Meeting</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; font-size: 12px; }
            h1 { font-size: 18px; margin: 0 0 4px 0; }
            .meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 14px 0 18px; padding: 10px; border: 1px solid #cbd5e1; background: #f8fafc; }
            table { width: 100%; border-collapse: collapse; font-size: 11px; }
            th, td { border: 1px solid #cbd5e1; padding: 6px; text-align: left; vertical-align: top; }
            th { background: #e2e8f0; font-weight: 700; }
            @media print { @page { size: landscape; margin: 10mm; } }
          </style>
        </head>
        <body>
          <h1>FlagstoneOS — Official Minutes of Meeting (${selectedMeeting.meetingCode})</h1>
          <div style="color:#475569">${selectedMeeting.title}</div>
          <div class="meta">
            <div><b>Date:</b> ${selectedMeeting.meetingDate}</div>
            <div><b>Type:</b> ${selectedMeeting.meetingType}</div>
            <div><b>Status:</b> ${selectedMeeting.status}</div>
            <div><b>Location:</b> ${selectedMeeting.location}</div>
            <div><b>Chairperson:</b> ${selectedMeeting.chairperson}</div>
            <div><b>Attendees:</b> ${selectedMeeting.attendeesSummary || '—'}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Ref ID</th><th>Agenda</th><th>Discipline</th><th>Zone / Location</th>
                <th>Discussion &amp; Action</th><th>Org</th><th>Owner</th>
                <th>Raised</th><th>Target</th><th>Priority</th><th>Carry</th><th>Status</th><th>Remarks</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  // Calendar Grid Calculation
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayMeetings = meetings.filter((m) => m.meetingDate === iso);
      cells.push({ day: d, iso, dayMeetings });
    }
    return cells;
  }, [calendarMonth, meetings]);

  const formatCountdown = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Engine 2: Live Minutes of Meeting (MoM)
          </h2>
          <p className="text-xs text-slate-500">
            13-column action register, immutable lock lifecycle, chronic aging alerts, and official exports.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
            <button
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                viewMode === 'list' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" /> Register
            </button>
            <button
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                viewMode === 'calendar' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" /> Calendar
            </button>
          </div>

          <button
            onClick={() => setNewMeetingOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Meeting
          </button>
        </div>
      </div>

      {/* Calendar View */}
      {viewMode === 'calendar' && (
        <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              {calendarMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}
            </h3>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 text-slate-600" />
              </button>
              <button
                onClick={() => setCalendarMonth(new Date())}
                className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Today
              </button>
              <button
                onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4 text-slate-600" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell, idx) => (
              <div
                key={idx}
                className={`min-h-20 rounded-lg border p-1.5 ${
                  cell ? 'bg-white border-slate-200' : 'bg-slate-50 border-transparent'
                }`}
              >
                {cell && (
                  <>
                    <div className="text-[11px] font-semibold text-slate-500 mb-1">{cell.day}</div>
                    <div className="space-y-1">
                      {cell.dayMeetings.map((m) => (
                        <button
                          key={m.id}
                          onClick={() => {
                            setSelectedMeetingId(m.id);
                            setViewMode('list');
                          }}
                          className={`w-full text-left px-1.5 py-1 rounded text-[10px] font-semibold truncate border cursor-pointer ${meetingBadge(
                            m.status
                          )}`}
                        >
                          {m.meetingCode}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Register View */}
      {viewMode === 'list' && (
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
          {/* Left Meeting Selector List */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 px-1">
              Meetings ({meetings.length})
            </div>
            {meetings.map((m) => (
              <div
                key={m.id}
                onClick={() => setSelectedMeetingId(m.id)}
                className={`rounded-xl border p-3 cursor-pointer transition ${
                  selectedMeeting?.id === m.id
                    ? 'bg-blue-50/70 border-blue-400 shadow-xs'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-slate-900">{m.meetingCode}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${meetingBadge(m.status)}`}>
                    {m.status}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-800 mt-1 line-clamp-2">{m.title}</p>
                <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
                  <span>{m.meetingDate}</span>
                  <span>{m.meetingType}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Right Active Meeting Workspace */}
          <div className="xl:col-span-3 space-y-4">
            {selectedMeeting && (
              <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-xs space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {selectedMeeting.meetingCode}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${meetingBadge(selectedMeeting.status)}`}>
                        {selectedMeeting.status}
                      </span>
                      <span className="text-xs text-slate-500">{selectedMeeting.meetingDate}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-800 mt-1">{selectedMeeting.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {selectedMeeting.location} &bull; Chair: {selectedMeeting.chairperson}
                    </p>
                  </div>

                  {/* Lifecycle & Export Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={handleExportCsv}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> CSV
                    </button>
                    <button
                      onClick={handlePrintPdf}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Official PDF
                    </button>

                    {selectedMeeting.status === 'DRAFT' && (
                      <button
                        onClick={() => handleLockAction('lock', 'Grace window / lock sequence initiated.')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" /> Lock Meeting
                      </button>
                    )}

                    {selectedMeeting.status === 'GRACE_WINDOW' && (
                      <>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-800 font-mono text-xs font-bold">
                          <Clock className="w-3.5 h-3.5" />
                          {graceSecondsLeft !== null ? formatCountdown(graceSecondsLeft) : '--:--'}
                        </span>
                        <button
                          onClick={() => handleLockAction('abort-lock', 'Lock aborted back to DRAFT.')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Abort
                        </button>
                        <button
                          onClick={() => handleLockAction('finalize-lock', 'Meeting permanently LOCKED.')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" /> Finalize Now
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Action Bar (DRAFT only) */}
                {isDraft && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => setNewActionOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Action Item
                    </button>
                    <button
                      onClick={() => {
                        setBulkRows([]);
                        setBulkError('');
                        setBulkImportOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-blue-600" /> Bulk Import CSV
                    </button>
                    <button
                      onClick={openCarryDrawer}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      <ArrowDownToLine className="w-3.5 h-3.5 text-amber-600" /> Import Open Actions
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Chronic Aging Alert Banner */}
            {chronicCount > 0 && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 flex items-center gap-2.5 text-xs text-rose-900">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  <b>Chronic Aging Alert:</b> {chronicCount} action item(s) in this meeting have been carried forward repeatedly or are chronically overdue.
                </span>
              </div>
            )}

            {/* 13-Column Action Register Table */}
            <div className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Ref ID</th>
                    <th className="px-2.5 py-2.5 font-semibold whitespace-nowrap">Agenda</th>
                    <th className="px-2.5 py-2.5 font-semibold whitespace-nowrap">Discipline</th>
                    <th className="px-2.5 py-2.5 font-semibold whitespace-nowrap">Zone / Location</th>
                    <th className="px-3 py-2.5 font-semibold min-w-56">Discussion Point &amp; Action</th>
                    <th className="px-2.5 py-2.5 font-semibold whitespace-nowrap">Responsible Org</th>
                    <th className="px-2.5 py-2.5 font-semibold whitespace-nowrap">Owner</th>
                    <th className="px-2.5 py-2.5 font-semibold whitespace-nowrap">Raised</th>
                    <th className="px-2.5 py-2.5 font-semibold whitespace-nowrap">Target Date</th>
                    <th className="px-2.5 py-2.5 font-semibold whitespace-nowrap">Priority</th>
                    <th className="px-2.5 py-2.5 font-semibold whitespace-nowrap">Carry</th>
                    <th className="px-2.5 py-2.5 font-semibold whitespace-nowrap">Status</th>
                    <th className="px-3 py-2.5 font-semibold whitespace-nowrap text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {actions.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="px-4 py-8 text-center text-slate-400">
                        No action items recorded for this meeting yet.
                      </td>
                    </tr>
                  ) : (
                    actions.map((a) => (
                      <tr
                        key={a.id}
                        className={a.isChronicAging ? 'bg-rose-50/40 hover:bg-rose-50/70' : 'hover:bg-slate-50'}
                      >
                        <td className="px-3 py-2.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                          {a.persistentCode}
                          {a.isChronicAging && (
                            <span className="block text-[9px] font-sans font-bold text-rose-600 uppercase">
                              CHRONIC
                            </span>
                          )}
                        </td>
                        <td className="px-2.5 py-2.5 text-slate-600 whitespace-nowrap">{a.agendaRef}</td>
                        <td className="px-2.5 py-2.5 whitespace-nowrap">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]">
                            {a.discipline}
                          </span>
                        </td>
                        <td className="px-2.5 py-2.5 text-slate-600 whitespace-nowrap">
                          {a.zoneCode ? `${a.zoneCode} — ` : ''}
                          {a.locationRef}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{a.title}</div>
                          {a.description && (
                            <div className="text-[11px] text-slate-500 mt-0.5">{a.description}</div>
                          )}
                          {a.proofNotes && (
                            <div className="text-[11px] text-blue-700 mt-0.5 italic">
                              Remarks: {a.proofNotes}
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 py-2.5 text-slate-700 whitespace-nowrap">{a.responsibleOrg}</td>
                        <td className="px-2.5 py-2.5 text-slate-700 whitespace-nowrap">{a.actionOwnerName}</td>
                        <td className="px-2.5 py-2.5 text-slate-500 whitespace-nowrap">{a.raisedDate}</td>
                        <td className="px-2.5 py-2.5 whitespace-nowrap">
                          <span className={a.isOverdue ? 'text-rose-600 font-semibold' : 'text-slate-700'}>
                            {a.dueDate}
                          </span>
                        </td>
                        <td className="px-2.5 py-2.5 whitespace-nowrap">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${priorityBadge(a.priority)}`}>
                            {a.priority}
                          </span>
                        </td>
                        <td className="px-2.5 py-2.5 text-center whitespace-nowrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              a.carryCount >= 3
                                ? 'bg-rose-100 text-rose-700'
                                : a.carryCount > 0
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {a.carryCount}x
                          </span>
                        </td>
                        <td className="px-2.5 py-2.5 whitespace-nowrap">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${statusBadge(a.status)}`}>
                            {a.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-right">
                          {a.status !== 'CLOSED' && a.status !== 'VOID' && (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => handleCloseAction(a.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3 h-3" /> Close
                              </button>
                              <button
                                onClick={() => setVoidTarget(a)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-semibold cursor-pointer"
                              >
                                <Ban className="w-3 h-3" /> Void
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* + New Meeting Modal */}
      {newMeetingOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Create New Meeting</h3>
              <button onClick={() => setNewMeetingOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateMeeting} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Meeting Code *</label>
                  <input
                    required
                    placeholder="e.g. WPM-2026-50"
                    value={newMeeting.meetingCode}
                    onChange={(e) => setNewMeeting({ ...newMeeting, meetingCode: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Meeting Date *</label>
                  <input
                    type="date"
                    required
                    value={newMeeting.meetingDate}
                    onChange={(e) => setNewMeeting({ ...newMeeting, meetingDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
                <input
                  required
                  placeholder="Corridor 1 Weekly Interface Meeting #50"
                  value={newMeeting.title}
                  onChange={(e) => setNewMeeting({ ...newMeeting, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Meeting Type</label>
                  <select
                    value={newMeeting.meetingType}
                    onChange={(e) => setNewMeeting({ ...newMeeting, meetingType: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  >
                    {MEETING_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
                  <input
                    value={newMeeting.location}
                    onChange={(e) => setNewMeeting({ ...newMeeting, location: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Chairperson</label>
                <input
                  value={newMeeting.chairperson}
                  onChange={(e) => setNewMeeting({ ...newMeeting, chairperson: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Attendees Summary</label>
                <input
                  value={newMeeting.attendeesSummary}
                  onChange={(e) => setNewMeeting({ ...newMeeting, attendeesSummary: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewMeetingOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Create Meeting
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* + Add Action Item Modal */}
      {newActionOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Add 13-Column MoM Action Item</h3>
              <button onClick={() => setNewActionOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddAction} className="p-5 space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Agenda Ref</label>
                  <input
                    value={newAction.agendaRef}
                    onChange={(e) => setNewAction({ ...newAction, agendaRef: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Discipline</label>
                  <select
                    value={newAction.discipline}
                    onChange={(e) => setNewAction({ ...newAction, discipline: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    {DISCIPLINES.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={newAction.priority}
                    onChange={(e) => setNewAction({ ...newAction, priority: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Linked Zone (Optional)</label>
                  <select
                    value={newAction.zoneId}
                    onChange={(e) => setNewAction({ ...newAction, zoneId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="">General / Station-Wide</option>
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>{z.zoneCode} — {z.roomNo}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Location Ref</label>
                  <input
                    placeholder="e.g. B1 Concourse / Grid G-08"
                    value={newAction.locationRef}
                    onChange={(e) => setNewAction({ ...newAction, locationRef: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Discussion Point / Title *</label>
                <input
                  required
                  placeholder="Concise summary of the issue or decision..."
                  value={newAction.title}
                  onChange={(e) => setNewAction({ ...newAction, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Action Required</label>
                <textarea
                  rows={2}
                  placeholder="Specific deliverable or site action required..."
                  value={newAction.description}
                  onChange={(e) => setNewAction({ ...newAction, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Responsible Org</label>
                  <input
                    value={newAction.responsibleOrg}
                    onChange={(e) => setNewAction({ ...newAction, responsibleOrg: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Action Owner</label>
                  <input
                    placeholder="Name"
                    value={newAction.actionOwnerName}
                    onChange={(e) => setNewAction({ ...newAction, actionOwnerName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Target Date *</label>
                  <input
                    type="date"
                    required
                    value={newAction.dueDate}
                    onChange={(e) => setNewAction({ ...newAction, dueDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewActionOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Save Action
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Import CSV Modal */}
      {bulkImportOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <FileSpreadsheet className="w-4 h-4 text-blue-600" /> Bulk Import MoM Actions (CSV)
              </div>
              <button onClick={() => setBulkImportOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-xs text-slate-600">
                  Use the standard template to upload multiple meeting actions at once.
                </span>
                <button
                  type="button"
                  onClick={downloadCsvTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-blue-700 hover:bg-blue-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Download CSV Template
                </button>
              </div>

              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileUpload}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
              />

              {bulkError && (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {bulkError}
                </div>
              )}

              {bulkRows.length > 0 && (
                <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-2.5 py-2">Agenda</th>
                        <th className="px-2.5 py-2">Discipline</th>
                        <th className="px-2.5 py-2">Discussion Point</th>
                        <th className="px-2.5 py-2">Org</th>
                        <th className="px-2.5 py-2">Target Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bulkRows.map((r, i) => (
                        <tr key={i}>
                          <td className="px-2.5 py-1.5">{r.agendaRef}</td>
                          <td className="px-2.5 py-1.5">{r.discipline}</td>
                          <td className="px-2.5 py-1.5 font-medium text-slate-900">{r.title}</td>
                          <td className="px-2.5 py-1.5">{r.responsibleOrg}</td>
                          <td className="px-2.5 py-1.5">{r.dueDate}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setBulkImportOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  disabled={bulkRows.length === 0}
                  onClick={handleConfirmBulkImport}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Import {bulkRows.length} Row(s)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual Import Open Actions Slide-Over Drawer */}
      {carryDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Import Open Actions</h3>
                <p className="text-xs text-slate-500">Pull unresolved actions from prior meetings into {selectedMeeting?.meetingCode}.</p>
              </div>
              <button onClick={() => setCarryDrawerOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto space-y-2">
              {carryableActions.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">No carryable open actions found in other meetings.</p>
              ) : (
                carryableActions.map((a) => {
                  const checked = selectedCarryIds.includes(a.id);
                  return (
                    <label
                      key={a.id}
                      className={`block rounded-lg border p-3 cursor-pointer transition ${
                        checked ? 'bg-blue-50 border-blue-400' : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedCarryIds((prev) =>
                              checked ? prev.filter((id) => id !== a.id) : [...prev, a.id]
                            )
                          }
                          className="mt-0.5"
                        />
                        <div className="text-xs">
                          <div className="font-mono font-bold text-slate-900">
                            {a.persistentCode} <span className="font-sans font-normal text-slate-500">({a.originMeetingCode})</span>
                          </div>
                          <div className="text-slate-800 font-medium mt-0.5">{a.title}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Due: {a.dueDate} &bull; Carry: {a.carryCount}x
                          </div>
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>

            <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => setCarryDrawerOpen(false)}
                className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                disabled={selectedCarryIds.length === 0}
                onClick={handleImportCarryable}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                Import Selected ({selectedCarryIds.length})
              </button>
            </div>
          </div>
        </div>
      )}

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
