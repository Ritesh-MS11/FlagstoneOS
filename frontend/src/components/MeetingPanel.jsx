import { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';

const MEETING_TYPES = ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Adhoc', 'Cancelled'];

const INITIAL_FILTERS = {
  meetingDate: '',
  meetingNo: '',
  subject: '',
  type: '',
  topic: '',
  slNo: '',
  description: '',
  leadPerson: '',
  dateRaised: '',
  actualTargetDate: '',
  revisedTargetDate: '',
  pendingWith: '',
  leadPersonRemarks: '',
  status: '',
  remarks: '',
};

function normalizeCadence(rawType, meetingStatus) {
  const s = (meetingStatus || '').toUpperCase();
  const t = (rawType || '').toUpperCase();
  if (s === 'CANCELLED' || t.includes('CANCEL')) return 'Cancelled';
  if (t.includes('DAILY')) return 'Daily';
  if (t.includes('WEEKLY')) return 'Weekly';
  if (t.includes('MONTHLY')) return 'Monthly';
  if (t.includes('QUARTERLY')) return 'Quarterly';
  if (t.includes('ADHOC')) return 'Adhoc';
  return 'Weekly';
}

function cadenceBadgeClass(label) {
  switch (label) {
    case 'Daily':
      return 'bg-teal-50 text-teal-800 border-teal-200';
    case 'Weekly':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'Monthly':
      return 'bg-cyan-50 text-cyan-800 border-cyan-200';
    case 'Quarterly':
      return 'bg-slate-100 text-slate-800 border-slate-300';
    case 'Adhoc':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Cancelled':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

function statusBadgeClass(status, isChronic) {
  const s = (status || 'OPEN').toUpperCase();
  if (s === 'CLOSED' || s === 'COMPLETED') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (isChronic || s === 'OVERDUE' || s === 'CHRONIC') {
    return 'bg-amber-50 text-amber-800 border-amber-200';
  }
  return 'bg-blue-50 text-blue-700 border-blue-200';
}

function formatDate(val) {
  if (!val) return '';
  return String(val).slice(0, 10);
}

function calcAgingDays(targetDate, status, closedAt) {
  const s = (status || '').toUpperCase();
  if (!targetDate) return 0;
  if ((s === 'CLOSED' || s === 'COMPLETED') && !closedAt) return 0;
  const end = (s === 'CLOSED' || s === 'COMPLETED') && closedAt ? new Date(closedAt) : new Date();
  const endMid = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const parts = formatDate(targetDate).split('-').map(Number);
  if (parts.length !== 3) return 0;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const diff = Math.floor((endMid - target) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}

export default function MeetingPanel({
  meetings = [],
  zones = [],
  activeUserId,
  initialMeetingId,
  onSelectMeeting,
  onRefresh,
  onToast,
}) {
  // 'ALL' = Master Register across all meetings, otherwise a specific meeting ID
  const [scopeId, setScopeId] = useState(initialMeetingId ? String(initialMeetingId) : 'ALL');
  const [allPoints, setAllPoints] = useState([]);
  const [loadingPoints, setLoadingPoints] = useState(false);

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [sortConfig, setSortConfig] = useState({ key: 'meetingDate', dir: 'desc' });

  const [showIoMenu, setShowIoMenu] = useState(false);
  const ioMenuRef = useRef(null);

  // Modals
  const [showNewMeeting, setShowNewMeeting] = useState(false);
  const [activeScope, setActiveScope] = useState('CORE'); // 'CORE' | imported meetingId
  const [showLockConfirm, setShowLockConfirm] = useState(false);
  const [exportPrompt, setExportPrompt] = useState(null); // null | 'csv' | 'pdf'
  const [exportScopeId, setExportScopeId] = useState('ALL');
  const [openActionMenuId, setOpenActionMenuId] = useState(null);
  const [showAddPoint, setShowAddPoint] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [newMeetingForm, setNewMeetingForm] = useState({
    meetingCode: '',
    title: '',
    meetingType: 'WEEKLY',
    meetingDate: new Date().toISOString().slice(0, 10),
    startTime: '09:30',
    endTime: '11:00',
  });

  const [newPointForm, setNewPointForm] = useState({
    meetingId: '',
    slNo: '',
    topic: '',
    zoneId: '',
    description: '',
    leadPerson: '',
    dateRaised: new Date().toISOString().slice(0, 10),
    actualTargetDate: '',
    revisedTargetDate: '',
    pendingWith: '',
    leadPersonRemarks: '',
    status: 'OPEN',
    remarks: '',
  });

  // Sync external selection (e.g., clicking a card from Meeting Calendar)
  useEffect(() => {
    if (initialMeetingId) {
      setScopeId(String(initialMeetingId));
    }
  }, [initialMeetingId]);

  // Close Import/Export dropdown on outside click
  useEffect(() => {
    const onDocClick = (e) => {
      if (ioMenuRef.current && !ioMenuRef.current.contains(e.target)) {
        setShowIoMenu(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const selectedMeeting = useMemo(
    () => (scopeId === 'ALL' ? null : meetings.find((m) => String(m.id) === String(scopeId)) || null),
    [meetings, scopeId]
  );

  // Fetch points for either all meetings (Master Register) or the selected meeting
  const loadPoints = async () => {
    if (!meetings.length) {
      setAllPoints([]);
      return;
    }
    setLoadingPoints(true);
    try {
      const targetMeetings =
        scopeId === 'ALL'
          ? meetings
          : meetings.filter((m) => String(m.id) === String(scopeId));

      const responses = await Promise.all(
        targetMeetings.map(async (m) => {
          try {
            const items = (await apiRequest(`/meetings/${m.id}/actions`)) || [];
            return items.map((pt, idx) => ({
              ...pt,
              _meetingId: m.id,
              _meetingDate: formatDate(m.meetingDate),
              _meetingNo: m.meetingCode || `MTG-${m.id}`,
              _subject: m.title || '—',
              _type: normalizeCadence(m.meetingType, m.status),
              _meetingStatus: m.status || 'DRAFT',
              _topic: pt.discipline || pt.zoneName || pt.locationRef || 'General',
              _slNo: pt.agendaRef || pt.persistentCode || `${idx + 1}`,
              _description: pt.description || pt.title || '',
              _leadPerson: pt.actionOwnerName || '',
              _dateRaised: formatDate(pt.raisedDate || m.meetingDate),
              _actualTargetDate: formatDate(pt.dueDate),
              _revisedTargetDate: '',
              _pendingWith: pt.responsibleOrg || '',
              _leadPersonRemarks: pt.proofNotes || '',
              _status: (pt.status || 'OPEN').toUpperCase(),
              _remarks: pt.proofNotes || '',
            }));
          } catch {
            return [];
          }
        })
      );
      setAllPoints(responses.flat());
    } finally {
      setLoadingPoints(false);
    }
  };

  useEffect(() => {
    loadPoints();
  }, [meetings, scopeId]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const toggleDateSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, dir: 'asc' };
      if (prev.dir === 'asc') return { key, dir: 'desc' };
      if (prev.dir === 'desc') return { key: '', dir: '' };
      return { key, dir: 'asc' };
    });
  };

  const clearAllFilters = () => {
    setFilters(INITIAL_FILTERS);
    setSortConfig({ key: 'meetingDate', dir: 'desc' });
  };

  const hasActiveFilters = Object.values(filters).some((v) => v !== '');

  // Auto-populated filter options
  const topicOptions = useMemo(
    () => [...new Set(allPoints.map((p) => p._topic).filter(Boolean))].sort(),
    [allPoints]
  );

  const pendingWithOptions = useMemo(
    () => [...new Set(allPoints.map((p) => p._pendingWith).filter(Boolean))].sort(),
    [allPoints]
  );

  const statusOptions = ['OPEN', 'IN_PROGRESS', 'CLOSED', 'CHRONIC', 'VOIDED'];

  // Filtered & sorted rows
  const filteredPoints = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);

    const matchDateCond = (dateVal, cond) => {
      if (!cond) return true;
      if (!dateVal) return false;
      if (cond === 'OVERDUE') return dateVal < todayStr;
      if (cond === 'TODAY') return dateVal === todayStr;
      if (cond === 'UPCOMING') return dateVal > todayStr;
      return dateVal.includes(cond);
    };

    const result = allPoints.filter((p) => {
      const aging = calcAgingDays(p._revisedTargetDate || p._actualTargetDate, p._status, p.closedAt || p.updatedAt);
      const isChronic = aging > 0;

      const meetingObj = meetings.find((m) => String(m.id) === String(p._meetingId ?? p.currentMeetingId ?? p.meetingId));
      const rowScope = meetingObj?.scopeName || null;
      if (activeScope === 'CORE') {
        if (rowScope) return false;
      } else if (rowScope !== activeScope) {
        return false;
      }
      if (filters.meetingDate && !p._meetingDate.includes(filters.meetingDate)) return false;
      if (filters.meetingNo && !p._meetingNo.toLowerCase().includes(filters.meetingNo.toLowerCase())) return false;
      if (filters.subject && !p._subject.toLowerCase().includes(filters.subject.toLowerCase())) return false;
      if (filters.type && p._type !== filters.type) return false;
      if (filters.topic && p._topic !== filters.topic) return false;
      if (filters.slNo && !String(p._slNo).toLowerCase().includes(filters.slNo.toLowerCase())) return false;
      if (filters.description && !p._description.toLowerCase().includes(filters.description.toLowerCase())) return false;
      if (filters.leadPerson && !p._leadPerson.toLowerCase().includes(filters.leadPerson.toLowerCase())) return false;
      if (filters.dateRaised && !p._dateRaised.includes(filters.dateRaised)) return false;
      if (!matchDateCond(p._actualTargetDate, filters.actualTargetDate)) return false;
      if (!matchDateCond(p._revisedTargetDate, filters.revisedTargetDate)) return false;
      if (filters.pendingWith && p._pendingWith !== filters.pendingWith) return false;
      if (
        filters.leadPersonRemarks &&
        !p._leadPersonRemarks.toLowerCase().includes(filters.leadPersonRemarks.toLowerCase())
      ) {
        return false;
      }
      if (filters.status) {
        if (filters.status === 'CHRONIC') {
          if (!isChronic || p._status === 'VOID' || p._status === 'VOIDED' || p._status === 'CLOSED') return false;
        } else if (filters.status === 'VOIDED') {
          if (p._status !== 'VOID' && p._status !== 'VOIDED') return false;
        } else if (p._status !== filters.status) {
          return false;
        }
      }
      if (filters.remarks && !p._remarks.toLowerCase().includes(filters.remarks.toLowerCase())) return false;
      return true;
    });

    if (sortConfig.key && sortConfig.dir) {
      const fieldMap = {
        meetingDate: '_meetingDate',
        dateRaised: '_dateRaised',
        actualTargetDate: '_actualTargetDate',
        revisedTargetDate: '_revisedTargetDate',
      };
      const field = fieldMap[sortConfig.key];
      if (field) {
        result.sort((a, b) => {
          const da = a[field] || '';
          const db = b[field] || '';
          if (da === db) return 0;
          if (!da) return 1;
          if (!db) return -1;
          return sortConfig.dir === 'asc' ? da.localeCompare(db) : db.localeCompare(da);
        });
      }
    }

    return result;
  }, [allPoints, filters, sortConfig, activeScope, meetings]);

  const activeCount = useMemo(
    () =>
      allPoints.filter(
        (p) =>
          p._status !== 'CLOSED' &&
          p._status !== 'COMPLETED' &&
          p._status !== 'VOID' &&
          p._status !== 'VOIDED'
      ).length,
    [allPoints]
  );

  // Actions
  const handleCreateMeeting = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await apiRequest('/meetings', {
        method: 'POST',
        userId: activeUserId,
        body: newMeetingForm,
      });
      onToast?.('success', 'Meeting Created', `${created.meetingCode} created.`);
      setShowNewMeeting(false);
      await onRefresh?.();
      if (created?.id) {
        setScopeId(String(created.id));
        onSelectMeeting?.(created.id);
      }
    } catch (err) {
      onToast?.('error', `${err.status} ${err.error}`, err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddPoint = async (e) => {
    e.preventDefault();
    const targetMeetingId =
      newPointForm.meetingId || (selectedMeeting ? selectedMeeting.id : meetings[0]?.id);
    if (!targetMeetingId) return;

    setSubmitting(true);
    try {
      await apiRequest(`/meetings/${targetMeetingId}/actions`, {
        method: 'POST',
        userId: activeUserId,
        body: {
          zoneId: newPointForm.zoneId ? Number(newPointForm.zoneId) : null,
          agendaRef: newPointForm.slNo || '1.1',
          discipline: newPointForm.topic || 'GENERAL',
          title: newPointForm.description,
          description: newPointForm.description,
          responsibleOrg: newPointForm.pendingWith || 'PMC Supervision',
          ownerUserId: activeUserId,
          actionOwnerName: newPointForm.leadPerson || null,
          raisedDate: newPointForm.dateRaised || null,
          dueDate: newPointForm.actualTargetDate || new Date().toISOString().slice(0, 10),
          priority: 'MEDIUM',
          isGateBlocker: false,
        },
      });
      onToast?.('success', 'Action Point Added', 'New action point recorded.');
      setShowAddPoint(false);
      setNewPointForm({
        meetingId: '',
        slNo: '',
        topic: '',
        zoneId: '',
        description: '',
        leadPerson: '',
        dateRaised: new Date().toISOString().slice(0, 10),
        actualTargetDate: '',
        revisedTargetDate: '',
        pendingWith: '',
        leadPersonRemarks: '',
        status: 'OPEN',
        remarks: '',
      });
      await loadPoints();
    } catch (err) {
      onToast?.('error', `${err.status} ${err.error}`, err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLockMeeting = async () => {
    if (!selectedMeeting) return;
    try {
      await apiRequest(`/meetings/${selectedMeeting.id}/lock`, {
        method: 'POST',
        userId: activeUserId,
      });
      onToast?.('success', 'Meeting Locked', `${selectedMeeting.meetingCode} lock initiated.`);
      await onRefresh?.();
    } catch (err) {
      onToast?.('error', `${err.status} ${err.error}`, err.message);
    }
  };

  const handleExportCsv = (scopeKey) => {
    setShowIoMenu(false);
    const exportList =
      scopeKey && scopeKey !== 'ALL'
        ? allPoints.filter((p) => {
            const meetingObj = meetings.find(
              (m) => String(m.id) === String(p._meetingId ?? p.currentMeetingId ?? p.meetingId)
            );
            const rowScope = meetingObj?.scopeName || null;
            return scopeKey === 'CORE' ? !rowScope : rowScope === scopeKey;
          })
        : filteredPoints;
    const headers = [
      'Meeting Date',
      'Meeting No',
      'Subject',
      'Type',
      'Topic',
      'SL NO',
      'Description',
      'Lead Person',
      'Date Raised',
      'Actual Target Date',
      'Revised Target Date',
      'Pending With',
      'Lead Person Remarks',
      'Status',
      'Remarks',
    ];
    const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filteredPoints.map((p) =>
      [
        p._meetingDate,
        p._meetingNo,
        p._subject,
        p._type,
        p._topic,
        p._slNo,
        p._description,
        p._leadPerson,
        p._dateRaised,
        p._actualTargetDate,
        p._revisedTargetDate,
        p._pendingWith,
        p._leadPersonRemarks,
        p._status,
        p._remarks,
      ]
        .map(escape)
        .join(',')
    );
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows.map((r) => r.split(',').map((c) => c.replace(/^"|"$/g, '')))]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'MoM Register');
    XLSX.writeFile(
      wb,
      selectedMeeting ? `${selectedMeeting.meetingCode}_MoM.xlsx` : 'FlagstoneOS_Master_Meeting_Points.xlsx'
    );
  };

  const handleExportPdf = (scopeKey) => {
    setShowIoMenu(false);
    const exportList =
      scopeKey && scopeKey !== 'ALL'
        ? allPoints.filter((p) => {
            const meetingObj = meetings.find(
              (m) => String(m.id) === String(p._meetingId ?? p.currentMeetingId ?? p.meetingId)
            );
            const rowScope = meetingObj?.scopeName || null;
            return scopeKey === 'CORE' ? !rowScope : rowScope === scopeKey;
          })
        : filteredPoints;

    const scopeLabel =
      scopeKey === 'CORE' ? 'All Underground Metro Meetings' : scopeKey || 'Master Register';

    const esc = (s) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const rowsHtml = exportList
      .map(
        (p) => `<tr>
          <td>${esc(p._meetingDate)}</td>
          <td>${esc(p._meetingNo)}</td>
          <td>${esc(p._subject)}</td>
          <td>${esc(p._type)}</td>
          <td>${esc(p._topic)}</td>
          <td>${esc(p._slNo)}</td>
          <td>${esc(p._description)}</td>
          <td>${esc(p._leadPerson)}</td>
          <td>${esc(p._actualTargetDate)}</td>
          <td>${esc(p._pendingWith)}</td>
          <td>${esc(p._status)}</td>
        </tr>`
      )
      .join('');

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      window.print();
      return;
    }
    doc.open();
    doc.write(`<!doctype html><html><head><title>FlagstoneOS MoM Report - ${esc(scopeLabel)}</title>
      <style>
        @page { size: landscape; margin: 0; }
        body { font-family: Inter, Arial, sans-serif; color: #0f172a; font-size: 10px; padding: 12mm; }
        h1 { font-size: 16px; margin: 0 0 4px; }
        .meta { color: #475569; margin-bottom: 12px; font-size: 11px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #cbd5e1; padding: 5px 6px; text-align: left; vertical-align: top; }
        th { background: #f1f5f9; font-weight: 700; font-size: 9px; text-transform: uppercase; }
      </style></head><body>
      <h1>FlagstoneOS — Official MoM Report</h1>
      <div class="meta">Scope: <strong>${esc(scopeLabel)}</strong> &bull; Total Points: <strong>${exportList.length}</strong> &bull; Generated: ${new Date().toLocaleString()}</div>
      <table><thead><tr>
        <th>Date</th><th>Meeting No</th><th>Subject</th><th>Type</th><th>Topic</th><th>SL</th>
        <th>Description</th><th>Lead</th><th>Target Date</th><th>Pending With</th><th>Status</th>
      </tr></thead><tbody>${rowsHtml}</tbody></table>
      </body></html>`);
    doc.close();
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  };

  const sortIndicator = (key) => {
    if (sortConfig.key !== key || !sortConfig.dir) return '↕';
    return sortConfig.dir === 'asc' ? '↑' : '↓';
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Meeting Points</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            15-column master action register with per-column filtering, chronic aging alerts, and official exports.
          </p>
        </div>
      </div>

      {/* Top Controls Bar */}
      <div className="rounded-xl bg-white border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Meeting Scope Dropdown */}
          <select
            value={scopeId}
            onChange={(e) => {
              const val = e.target.value;
              setScopeId(val);
              if (val !== 'ALL') onSelectMeeting?.(Number(val));
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 min-w-[280px]"
          >
            <option value="ALL">All Meetings (Master Register)</option>
            {meetings.map((m) => (
              <option key={m.id} value={String(m.id)}>
                {m.meetingCode} · {m.title} · {formatDate(m.meetingDate)}
              </option>
            ))}
          </select>

          {selectedMeeting ? (
            <>
              <span
                className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${cadenceBadgeClass(
                  normalizeCadence(selectedMeeting.meetingType, selectedMeeting.status)
                )}`}
              >
                {normalizeCadence(selectedMeeting.meetingType, selectedMeeting.status)}
              </span>
              {(() => {
                const isGraceExpired =
                  selectedMeeting.status === 'GRACE_WINDOW' &&
                  selectedMeeting.graceExpiresAt &&
                  new Date(selectedMeeting.graceExpiresAt) <= new Date();
                const effectiveStatus = isGraceExpired ? 'LOCKED' : (selectedMeeting.status || 'DRAFT');
                return (
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
                      effectiveStatus === 'LOCKED'
                        ? 'bg-slate-100 text-slate-700 border-slate-300'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {effectiveStatus}
                  </span>
                );
              })()}
            </>
          ) : (
            <>
              <span className="px-2.5 py-0.5 rounded-full border bg-indigo-50 text-indigo-700 border-indigo-200 text-[11px] font-semibold">
                Master Register
              </span>
              <span className="px-2.5 py-0.5 rounded-full border bg-slate-50 text-slate-600 border-slate-200 text-[11px] font-medium">
                15 Columns
              </span>
            </>
          )}
        </div>

        {/* Right Action Buttons */}
        <div className="flex items-center gap-2">
          {selectedMeeting &&
            selectedMeeting.status !== 'LOCKED' &&
            !(
              selectedMeeting.status === 'GRACE_WINDOW' &&
              selectedMeeting.graceExpiresAt &&
              new Date(selectedMeeting.graceExpiresAt) <= new Date()
            ) && (
            <button
              type="button"
              onClick={() => {
                if (selectedMeeting.status === 'GRACE_WINDOW') {
                  setShowLockConfirm(true);
                } else {
                  handleLockMeeting();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-semibold transition cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" /> Lock MoM
            </button>
          )}

          {/* Consolidated Import / Export Menu */}
          <div className="relative" ref={ioMenuRef}>
            <button
              type="button"
              onClick={() => setShowIoMenu((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Import / Export
              <ChevronDown className="w-3.5 h-3.5 opacity-70" />
            </button>

            {showIoMenu && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-lg bg-white border border-slate-200 shadow-lg py-1 z-30 text-xs">
                <label className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" />
                  Import Excel
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      setShowIoMenu(false);
                      if (!file) return;
                      try {
                        const buf = await file.arrayBuffer();
                        const wb = XLSX.read(buf, { type: 'array' });
                        const firstSheet = wb.Sheets[wb.SheetNames[0]];
                        const rawRows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
                        if (rawRows.length === 0) {
                          onToast?.('error', 'Import Failed', 'Excel sheet has no data rows.');
                          return;
                        }
                        const excelTitle = file.name.replace(/\.(xlsx|xls)$/i, '').trim() || 'Imported MoM';
                        const todayStr = new Date().toISOString().slice(0, 10);
                        const pick = (row, keys) => {
                          const foundKey =
                            Object.keys(row).find((k) => keys.some((n) => k.toLowerCase().trim() === n)) ||
                            Object.keys(row).find((k) => keys.some((n) => k.toLowerCase().includes(n)));
                          return foundKey ? String(row[foundKey] ?? '').trim() : '';
                        };
                        const parseDate = (val, fallback) => {
                          if (!val) return fallback;
                          if (/^\d{4}-\d{2}-\d{2}/.test(val)) return val.slice(0, 10);
                          if (/^\d{5}$/.test(val)) {
                            const d = new Date((Number(val) - 25569) * 86400 * 1000);
                            if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
                          }
                          return fallback;
                        };
                        const byMeetingNo = new Map();
                        rawRows.forEach((row, i) => {
                          const mNo = pick(row, ['meeting no', 'meeting code']) || `IMP-${i + 1}`;
                          if (!byMeetingNo.has(mNo)) {
                            byMeetingNo.set(mNo, {
                              meetingCode: mNo,
                              title: pick(row, ['subject']) || excelTitle,
                              meetingType: (pick(row, ['type']) || 'WEEKLY').toUpperCase(),
                              meetingDate: parseDate(pick(row, ['meeting date']), todayStr),
                              rows: [],
                            });
                          }
                          const desc = pick(row, ['description', 'point', 'item', 'action']) || `Imported Point ${i + 1}`;
                          byMeetingNo.get(mNo).rows.push({
                            agendaRef: pick(row, ['sl no', 'sl']) || String(i + 1),
                            discipline: (pick(row, ['topic', 'discipline', 'dept']) || 'GENERAL').slice(0, 30),
                            title: desc.trim().slice(0, 120) || `Imported Point ${i + 1}`,
                            description: desc,
                            responsibleOrg: pick(row, ['pending with', 'pending']) || undefined,
                            actionOwnerName: pick(row, ['lead person', 'lead', 'owner']) || 'Project Lead',
                            raisedDate: parseDate(pick(row, ['date raised']), undefined),
                            dueDate: parseDate(pick(row, ['actual target date', 'target date', 'due date']), todayStr),
                            isGateBlocker: false,
                          });
                        });
                        let totalImported = 0;
                        for (const grp of byMeetingNo.values()) {
                          const createdMeeting = await apiRequest('/meetings', {
                            method: 'POST',
                            userId: activeUserId,
                            body: {
                              meetingCode: `${grp.meetingCode}-${Date.now().toString().slice(-4)}`,
                              title: grp.title,
                              meetingType: grp.meetingType,
                              meetingDate: grp.meetingDate,
                              startTime: '09:00',
                              endTime: '10:00',
                              scopeName: excelTitle,
                            },
                          });
                          await apiRequest(`/meetings/${createdMeeting.id}/actions/bulk-import`, {
                            method: 'POST',
                            userId: activeUserId,
                            body: { rows: grp.rows },
                          });
                          totalImported += grp.rows.length;
                        }
                        setActiveScope(excelTitle);
                        onToast?.('success', 'Excel Imported', `Created scope "${excelTitle}" (${byMeetingNo.size} meetings, ${totalImported} points).`);
                        await onRefresh?.();
                      } catch (err) {
                        onToast?.('error', 'Import Failed', err.message);
                      }
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowIoMenu(false);
                    setExportScopeId(activeScope || 'CORE');
                    setExportPrompt('csv');
                  }}
                  className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  Export Filtered Excel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowIoMenu(false);
                    setExportScopeId(activeScope || 'CORE');
                    setExportPrompt('pdf');
                  }}
                  className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-rose-600" />
                  Official PDF Report
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowNewMeeting(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New Meeting
          </button>

          <button
            type="button"
            onClick={() => {
              setNewPointForm((prev) => ({
                ...prev,
                meetingId: selectedMeeting ? String(selectedMeeting.id) : String(meetings[0]?.id || ''),
              }));
              setShowAddPoint(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Point
          </button>
        </div>
      </div>

      {/* Slim Scope & Counter Strip */}
      <div className="rounded-lg bg-white border border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {selectedMeeting ? (
            <>
              <span>
                Venue: <strong className="text-slate-800">{selectedMeeting.location || 'Site Control Room'}</strong>
              </span>
              <span>•</span>
              <span>
                Chair: <strong className="text-slate-800">{selectedMeeting.chairperson || 'Project Lead'}</strong>
              </span>
              <span>•</span>
            </>
          ) : (
            <>
              <span>
                Scope:{' '}
                <select
                  value={activeScope}
                  onChange={(e) => setActiveScope(e.target.value)}
                  className="font-semibold text-slate-900 bg-transparent border-b border-slate-300 focus:outline-none focus:border-blue-600 cursor-pointer"
                >
                  <option value="CORE">
                    All Underground Metro Meetings ({meetings.filter((m) => !m.scopeName).length})
                  </option>
                  {[...new Set(meetings.map((m) => m.scopeName).filter(Boolean))].map((sName) => (
                    <option key={sName} value={sName}>
                      {sName}
                    </option>
                  ))}
                </select>
              </span>
              <span>•</span>
            </>
          )}
          <span>
            Total Points: <strong className="text-slate-900">{filteredPoints.length}</strong>
          </span>
          <span>•</span>
          <span>
            Active / Pending: <strong className="text-blue-700">{activeCount}</strong>
          </span>
          <span>•</span>
          <span>
            Showing <strong className="text-slate-900">{filteredPoints.length}</strong> of{' '}
            <strong className="text-slate-900">{filteredPoints.length}</strong>
          </span>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Clear all filters
          </button>
        )}
      </div>

      {/* Full-Width 15-Column Master Table */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1950px]">
            <thead>
              {/* Header Labels */}
              <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-3 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleDateSort('meetingDate')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Meeting Date <span className="font-mono text-blue-600">{sortIndicator('meetingDate')}</span>
                  </button>
                </th>
                <th className="px-3 py-3 whitespace-nowrap sticky left-0 z-20 bg-slate-50 border-r border-slate-200">
                  Meeting No
                </th>
                <th className="px-3 py-3 whitespace-nowrap">Subject</th>
                <th className="px-3 py-3 whitespace-nowrap">Type</th>
                <th className="px-3 py-3 whitespace-nowrap">Topic</th>
                <th className="px-3 py-3 whitespace-nowrap">SL NO</th>
                <th className="px-3 py-3 min-w-[260px]">Description</th>
                <th className="px-3 py-3 whitespace-nowrap">Lead Person</th>
                <th className="px-3 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleDateSort('dateRaised')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Date Raised <span className="font-mono text-blue-600">{sortIndicator('dateRaised')}</span>
                  </button>
                </th>
                <th className="px-3 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleDateSort('actualTargetDate')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Actual Target Date <span className="font-mono text-blue-600">{sortIndicator('actualTargetDate')}</span>
                  </button>
                </th>
                <th className="px-3 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleDateSort('revisedTargetDate')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    Revised Target Date <span className="font-mono text-blue-600">{sortIndicator('revisedTargetDate')}</span>
                  </button>
                </th>
                <th className="px-3 py-3 whitespace-nowrap">Pending With</th>
                <th className="px-3 py-3 min-w-[180px]">Lead Person Remarks</th>
                <th className="px-3 py-3 whitespace-nowrap">Status</th>
                <th className="px-3 py-3 min-w-[180px]">Remarks</th>
              </tr>

              {/* Inline 15-Column Filter Row */}
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-2 py-1.5">
                  <input
                    type="text"
                    value={filters.meetingDate}
                    onChange={(e) => updateFilter('meetingDate', e.target.value)}
                    placeholder="YYYY-MM-DD"
                    className="w-24 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  />
                </th>
                <th className="px-2 py-1.5 sticky left-0 z-20 bg-slate-50 border-r border-slate-200">
                  <input
                    type="text"
                    value={filters.meetingNo}
                    onChange={(e) => updateFilter('meetingNo', e.target.value)}
                    placeholder="Search no..."
                    className="w-28 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  />
                </th>
                <th className="px-2 py-1.5">
                  <input
                    type="text"
                    value={filters.subject}
                    onChange={(e) => updateFilter('subject', e.target.value)}
                    placeholder="Search subject..."
                    className="w-32 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  />
                </th>
                <th className="px-2 py-1.5">
                  <select
                    value={filters.type}
                    onChange={(e) => updateFilter('type', e.target.value)}
                    className="w-24 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  >
                    <option value="">All Types</option>
                    {MEETING_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </th>
                <th className="px-2 py-1.5">
                  <select
                    value={filters.topic}
                    onChange={(e) => updateFilter('topic', e.target.value)}
                    className="w-28 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  >
                    <option value="">All Topics</option>
                    {topicOptions.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </th>
                <th className="px-2 py-1.5">
                  <input
                    type="text"
                    value={filters.slNo}
                    onChange={(e) => updateFilter('slNo', e.target.value)}
                    placeholder="SL..."
                    className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  />
                </th>
                <th className="px-2 py-1.5">
                  <input
                    type="text"
                    value={filters.description}
                    onChange={(e) => updateFilter('description', e.target.value)}
                    placeholder="Search description..."
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  />
                </th>
                <th className="px-2 py-1.5">
                  <input
                    type="text"
                    value={filters.leadPerson}
                    onChange={(e) => updateFilter('leadPerson', e.target.value)}
                    placeholder="Lead..."
                    className="w-28 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  />
                </th>
                <th className="px-2 py-1.5">
                  <input
                    type="text"
                    value={filters.dateRaised}
                    onChange={(e) => updateFilter('dateRaised', e.target.value)}
                    placeholder="YYYY-MM-DD"
                    className="w-24 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  />
                </th>
                <th className="px-2 py-1.5">
                  <select
                    value={filters.actualTargetDate}
                    onChange={(e) => updateFilter('actualTargetDate', e.target.value)}
                    className="w-28 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  >
                    <option value="">All Dates</option>
                    <option value="OVERDUE">Overdue (&lt; Today)</option>
                    <option value="TODAY">Due Today</option>
                    <option value="UPCOMING">Upcoming (&gt; Today)</option>
                  </select>
                </th>
                <th className="px-2 py-1.5">
                  <select
                    value={filters.revisedTargetDate}
                    onChange={(e) => updateFilter('revisedTargetDate', e.target.value)}
                    className="w-28 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  >
                    <option value="">All Dates</option>
                    <option value="OVERDUE">Overdue (&lt; Today)</option>
                    <option value="TODAY">Due Today</option>
                    <option value="UPCOMING">Upcoming (&gt; Today)</option>
                  </select>
                </th>
                <th className="px-2 py-1.5">
                  <select
                    value={filters.pendingWith}
                    onChange={(e) => updateFilter('pendingWith', e.target.value)}
                    className="w-28 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  >
                    <option value="">All Pending</option>
                    {pendingWithOptions.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </th>
                <th className="px-2 py-1.5">
                  <input
                    type="text"
                    value={filters.leadPersonRemarks}
                    onChange={(e) => updateFilter('leadPersonRemarks', e.target.value)}
                    placeholder="Search remarks..."
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  />
                </th>
                <th className="px-2 py-1.5">
                  <select
                    value={filters.status}
                    onChange={(e) => updateFilter('status', e.target.value)}
                    className="w-24 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  >
                    <option value="">All Status</option>
                    {statusOptions.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </th>
                <th className="px-2 py-1.5">
                  <input
                    type="text"
                    value={filters.remarks}
                    onChange={(e) => updateFilter('remarks', e.target.value)}
                    placeholder="Search remarks..."
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-normal text-slate-700"
                  />
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200 text-xs text-slate-700">
              {loadingPoints ? (
                <tr>
                  <td colSpan={15} className="px-4 py-10 text-center text-slate-400">
                    Loading meeting points...
                  </td>
                </tr>
              ) : filteredPoints.length === 0 ? (
                <tr>
                  <td colSpan={15} className="px-4 py-10 text-center text-slate-400">
                    No meeting points match the current filters.
                  </td>
                </tr>
              ) : (
                filteredPoints.map((p) => {
                  const aging = calcAgingDays(p._revisedTargetDate || p._actualTargetDate, p._status, p.closedAt || p.updatedAt);
                  const isChronic = aging > 0;

                  return (
                    <tr key={`${p._meetingId}-${p.id}`} className="hover:bg-slate-50/70 transition">
                      <td className="px-3 py-3 font-mono text-[11px] whitespace-nowrap">
                        {p._meetingDate || '—'}
                      </td>
                      <td className="px-3 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap sticky left-0 z-10 bg-white border-r border-slate-100">
                        {p._meetingNo}
                      </td>
                      <td className="px-3 py-3 font-medium text-slate-900 max-w-[200px] truncate" title={p._subject}>
                        {p._subject}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-semibold ${cadenceBadgeClass(
                            p._type
                          )}`}
                        >
                          {p._type}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-700">{p._topic}</td>
                      <td className="px-3 py-3 font-mono text-slate-600 whitespace-nowrap">
                        {p._slNo}
                      </td>
                      <td className="px-3 py-3 text-slate-800 leading-relaxed">
                        {p._description || '—'}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-medium text-slate-800">
                        {p._leadPerson || '—'}
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] whitespace-nowrap">
                        {p._dateRaised || '—'}
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] whitespace-nowrap">
                        {p._actualTargetDate || '—'}
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] whitespace-nowrap">
                        {p._revisedTargetDate || '—'}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-slate-700">
                        {p._pendingWith || '—'}
                      </td>
                      <td className="px-3 py-3 text-slate-600 leading-relaxed">
                        {p._leadPersonRemarks || '—'}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBadgeClass(
                              p._status,
                              isChronic
                            )}`}
                          >
                            {p._status === 'CLOSED'
                              ? aging > 0
                                ? `CLOSED (+${aging}d)`
                                : 'CLOSED'
                              : p._status === 'VOID' || p._status === 'VOIDED'
                              ? 'VOIDED'
                              : isChronic
                              ? `CHRONIC +${aging}d`
                              : p._status}
                          </span>
                          {p._status !== 'CLOSED' && p._status !== 'COMPLETED' && p._status !== 'VOID' && p._status !== 'VOIDED' && (
                            <div
                              className="relative"
                              onMouseEnter={() => setOpenActionMenuId(p.id)}
                              onMouseLeave={() => setOpenActionMenuId(null)}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenActionMenuId((prev) => (prev === p.id ? null : p.id))
                                }
                                className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-[10px] font-semibold cursor-pointer transition"
                              >
                                Actions ▾
                              </button>
                              {openActionMenuId === p.id && (
                                <div className="absolute left-full top-1/2 -translate-y-1/2 pl-1.5 z-40">
                                  <div className="rounded-xl bg-white border border-slate-200 shadow-lg p-1 flex items-center gap-1 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        setOpenActionMenuId(null);
                                        try {
                                          await apiRequest(`/actions/${p.id}/close`, {
                                            method: 'PATCH',
                                            userId: activeUserId,
                                            body: { proofNotes: 'Closed from Master Register' },
                                          });
                                          onToast?.('success', 'Point Closed', `${p.persistentCode || p.id} marked CLOSED.`);
                                          await onRefresh?.();
                                        } catch (err) {
                                          onToast?.('error', 'Close Failed', err.message);
                                        }
                                      }}
                                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 cursor-pointer transition"
                                    >
                                      Close Point
                                    </button>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        setOpenActionMenuId(null);
                                        try {
                                          await apiRequest(`/actions/${p.id}/void`, {
                                            method: 'PATCH',
                                            userId: activeUserId,
                                            body: { justification: 'Voided from Master Register' },
                                          });
                                          onToast?.('success', 'Point Voided', `${p.persistentCode || p.id} marked VOID.`);
                                          await onRefresh?.();
                                        } catch (err) {
                                          onToast?.('error', 'Void Failed', err.message);
                                        }
                                      }}
                                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-rose-700 hover:bg-rose-50 cursor-pointer transition"
                                    >
                                      Void Point
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-slate-600 leading-relaxed">
                        {p._remarks || '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Export Scope Selector */}
      {exportPrompt && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              {exportPrompt === 'csv' ? 'Export Filtered Excel' : 'Export Official PDF Report'}
            </h3>
            <p className="text-xs text-slate-600">
              Select which meeting scope you would like to export:
            </p>
            <select
              value={exportScopeId}
              onChange={(e) => setExportScopeId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white text-slate-800"
            >
              <option value="CORE">All Underground Metro Meetings</option>
              {[...new Set(meetings.map((m) => m.scopeName).filter(Boolean))].map((sName) => (
                <option key={sName} value={sName}>
                  {sName}
                </option>
              ))}
            </select>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExportPrompt(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const fmt = exportPrompt;
                  setExportPrompt(null);
                  if (fmt === 'csv') handleExportCsv(exportScopeId);
                  else setTimeout(() => handleExportPdf(exportScopeId), 100);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                Export
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirm Immediate Lock */}
      {showLockConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Lock MoM Immediately?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              This meeting is currently in its <b>GRACE_WINDOW</b>. Locking it now will skip the remaining grace period and set its status to <b>LOCKED</b>.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowLockConfirm(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                No, Keep Grace Window
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLockConfirm(false);
                  handleLockMeeting();
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
              >
                Yes, Lock MoM
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: New Meeting */}
      {showNewMeeting && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Schedule New Meeting</h3>
              <button
                type="button"
                onClick={() => setShowNewMeeting(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateMeeting} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Meeting No *</label>
                  <input
                    required
                    value={newMeetingForm.meetingCode}
                    onChange={(e) => setNewMeetingForm({ ...newMeetingForm, meetingCode: e.target.value })}
                    placeholder="e.g. WPM-2026-52"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Type *</label>
                  <select
                    value={newMeetingForm.meetingType}
                    onChange={(e) => setNewMeetingForm({ ...newMeetingForm, meetingType: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
                  >
                    {MEETING_TYPES.map((t) => (
                      <option key={t} value={t.toUpperCase()}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Subject *</label>
                <input
                  required
                  value={newMeetingForm.title}
                  onChange={(e) => setNewMeetingForm({ ...newMeetingForm, title: e.target.value })}
                  placeholder="e.g. Corridor 1 Weekly Interface Meeting"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Meeting Date *</label>
                  <input
                    type="date"
                    required
                    value={newMeetingForm.meetingDate}
                    onChange={(e) => setNewMeetingForm({ ...newMeetingForm, meetingDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Time</label>
                  <input
                    type="time"
                    value={newMeetingForm.startTime}
                    onChange={(e) => setNewMeetingForm({ ...newMeetingForm, startTime: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">End Time</label>
                  <input
                    type="time"
                    value={newMeetingForm.endTime}
                    onChange={(e) => setNewMeetingForm({ ...newMeetingForm, endTime: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewMeeting(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Meeting'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Action Point */}
      {showAddPoint && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Add Meeting Action Point</h3>
              <button
                type="button"
                onClick={() => setShowAddPoint(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddPoint} className="p-5 space-y-3 text-xs max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Meeting *</label>
                  <select
                    required
                    value={newPointForm.meetingId}
                    onChange={(e) => setNewPointForm({ ...newPointForm, meetingId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
                  >
                    {meetings.map((m) => (
                      <option key={m.id} value={String(m.id)}>
                        {m.meetingCode} · {m.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">SL NO *</label>
                  <input
                    required
                    value={newPointForm.slNo}
                    onChange={(e) => setNewPointForm({ ...newPointForm, slNo: e.target.value })}
                    placeholder="e.g. 1.1"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Topic *</label>
                  <input
                    required
                    value={newPointForm.topic}
                    onChange={(e) => setNewPointForm({ ...newPointForm, topic: e.target.value })}
                    placeholder="e.g. Underground Pump Room"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Zone (Optional)</label>
                  <select
                    value={newPointForm.zoneId}
                    onChange={(e) => setNewPointForm({ ...newPointForm, zoneId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
                  >
                    <option value="">None</option>
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.zoneCode} — {z.zoneName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description *</label>
                <textarea
                  required
                  rows={2}
                  value={newPointForm.description}
                  onChange={(e) => setNewPointForm({ ...newPointForm, description: e.target.value })}
                  placeholder="Action item details..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Lead Person *</label>
                  <input
                    required
                    value={newPointForm.leadPerson}
                    onChange={(e) => setNewPointForm({ ...newPointForm, leadPerson: e.target.value })}
                    placeholder="e.g. Vikram Singh"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pending With *</label>
                  <input
                    required
                    value={newPointForm.pendingWith}
                    onChange={(e) => setNewPointForm({ ...newPointForm, pendingWith: e.target.value })}
                    placeholder="e.g. PMC Supervision"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date Raised</label>
                  <input
                    type="date"
                    value={newPointForm.dateRaised}
                    onChange={(e) => setNewPointForm({ ...newPointForm, dateRaised: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Actual Target Date</label>
                  <input
                    type="date"
                    value={newPointForm.actualTargetDate}
                    onChange={(e) => setNewPointForm({ ...newPointForm, actualTargetDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Revised Target Date</label>
                  <input
                    type="date"
                    value={newPointForm.revisedTargetDate}
                    onChange={(e) => setNewPointForm({ ...newPointForm, revisedTargetDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Lead Person Remarks</label>
                  <input
                    value={newPointForm.leadPersonRemarks}
                    onChange={(e) => setNewPointForm({ ...newPointForm, leadPersonRemarks: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Remarks</label>
                  <input
                    value={newPointForm.remarks}
                    onChange={(e) => setNewPointForm({ ...newPointForm, remarks: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddPoint(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Add Point'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
