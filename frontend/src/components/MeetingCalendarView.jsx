import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Filter, RotateCcw } from 'lucide-react';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_HEIGHT = 56;

const CATEGORY_CONFIG = [
  {
    key: 'DAILY',
    label: 'Daily',
    dot: 'bg-teal-600',
    chipActive: 'bg-teal-50 text-teal-800 border-teal-200',
    card: 'bg-teal-50/90 hover:bg-teal-100/80 text-teal-950 border-teal-200 border-l-teal-600',
  },
  {
    key: 'WEEKLY',
    label: 'Weekly',
    dot: 'bg-indigo-600',
    chipActive: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    card: 'bg-indigo-50/90 hover:bg-indigo-100/80 text-indigo-950 border-indigo-200 border-l-indigo-600',
  },
  {
    key: 'MONTHLY',
    label: 'Monthly',
    dot: 'bg-cyan-700',
    chipActive: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    card: 'bg-cyan-50/90 hover:bg-cyan-100/80 text-cyan-950 border-cyan-200 border-l-cyan-700',
  },
  {
    key: 'QUARTERLY',
    label: 'Quarterly',
    dot: 'bg-slate-700',
    chipActive: 'bg-slate-100 text-slate-800 border-slate-300',
    card: 'bg-slate-100/95 hover:bg-slate-200/80 text-slate-900 border-slate-300 border-l-slate-700',
  },
  {
    key: 'ADHOC',
    label: 'Adhoc',
    dot: 'bg-amber-600',
    chipActive: 'bg-amber-50 text-amber-800 border-amber-200',
    card: 'bg-amber-50/90 hover:bg-amber-100/80 text-amber-950 border-amber-200 border-l-amber-600',
  },
  {
    key: 'CANCELLED',
    label: 'Closed / Cancelled',
    dot: 'bg-rose-600',
    chipActive: 'bg-rose-50 text-rose-800 border-rose-200',
    card: 'bg-rose-50/75 hover:bg-rose-100/70 text-rose-900 border-rose-200 border-l-rose-600 opacity-85',
    strikeTitle: true,
  },
];

function toLocalMidnight(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function startOfWeekMonday(date) {
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(date, diff);
}

function isWeekend(date) {
  const d = date.getDay();
  return d === 0 || d === 6;
}

function formatHourLabel(hour) {
  return `${String(hour).padStart(2, '0')}:00`;
}

function parseTimeToMinutes(timeStr, fallbackMinutes) {
  if (!timeStr || typeof timeStr !== 'string') return fallbackMinutes;
  const parts = timeStr.split(':').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
    return fallbackMinutes;
  }
  return parts[0] * 60 + parts[1];
}

function formatMinutesToHHMM(totalMinutes) {
  const clamped = Math.max(0, Math.min(24 * 60, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function resolveCategoryKey(meeting) {
  const status = (meeting.status || '').toUpperCase();
  const type = (meeting.meetingType || '').toUpperCase();

  if (status === 'CANCELLED' || status === 'CLOSED' || status === 'LOCKED' || type === 'CANCELLED') {
    return 'CANCELLED';
  }
  if (type.includes('DAILY')) return 'DAILY';
  if (type.includes('WEEKLY')) return 'WEEKLY';
  if (type.includes('MONTHLY')) return 'MONTHLY';
  if (type.includes('QUARTERLY')) return 'QUARTERLY';
  if (type.includes('ADHOC')) return 'ADHOC';
  return 'WEEKLY';
}

function getCategoryMeta(key) {
  return CATEGORY_CONFIG.find((c) => c.key === key) || CATEGORY_CONFIG[1];
}

export default function MeetingCalendarView({
  meetings = [],
  selectedMeetingId,
  onSelectMeeting,
}) {
  const [calMode, setCalMode] = useState('month'); // 'month' | 'week' | 'day'
  const [cursorDate, setCursorDate] = useState(() => toLocalMidnight(new Date()));
  const [activeFilters, setActiveFilters] = useState([]); // empty = show all
  const [now, setNow] = useState(() => new Date());
  const timeGridRef = useRef(null);

  const todayKey = useMemo(() => toDateKey(toLocalMidnight(now)), [now]);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if ((calMode === 'week' || calMode === 'day') && timeGridRef.current) {
      timeGridRef.current.scrollTop = 8 * HOUR_HEIGHT - 16;
    }
  }, [calMode]);

  const toggleFilter = (key) => {
    setActiveFilters((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  // Count meetings per category for filter chips
  const categoryCounts = useMemo(() => {
    const counts = {};
    for (const c of CATEGORY_CONFIG) counts[c.key] = 0;
    for (const m of meetings) {
      const k = resolveCategoryKey(m);
      counts[k] = (counts[k] || 0) + 1;
    }
    return counts;
  }, [meetings]);

  // Filter & group meetings by YYYY-MM-DD
  const meetingsByDate = useMemo(() => {
    const map = {};
    for (const m of meetings) {
      const catKey = resolveCategoryKey(m);
      if (activeFilters.length > 0 && !activeFilters.includes(catKey)) {
        continue;
      }
      const key = (m.meetingDate || '').slice(0, 10);
      if (!key) continue;
      if (!map[key]) map[key] = [];

      const idx = map[key].length;
      const defaultStart = (9 + idx) * 60;
      const startMin = parseTimeToMinutes(m.startTime, defaultStart);
      const endMin = parseTimeToMinutes(m.endTime, startMin + 60);

      map[key].push({
        ...m,
        _catKey: catKey,
        _meta: getCategoryMeta(catKey),
        _startMin: startMin,
        _endMin: Math.max(endMin, startMin + 30),
      });
    }
    return map;
  }, [meetings, activeFilters]);

  const handleBack = () => {
    setCursorDate((prev) => {
      if (calMode === 'month') return new Date(prev.getFullYear(), prev.getMonth() - 1, 1);
      if (calMode === 'week') return addDays(prev, -7);
      return addDays(prev, -1);
    });
  };

  const handleNext = () => {
    setCursorDate((prev) => {
      if (calMode === 'month') return new Date(prev.getFullYear(), prev.getMonth() + 1, 1);
      if (calMode === 'week') return addDays(prev, 7);
      return addDays(prev, 1);
    });
  };

  const handleToday = () => {
    setCursorDate(toLocalMidnight(new Date()));
  };

  const headerLabel = useMemo(() => {
    if (calMode === 'month') {
      return cursorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    if (calMode === 'week') {
      const start = startOfWeekMonday(cursorDate);
      const end = addDays(start, 6);
      const s = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const e = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      return `${s} – ${e}`;
    }
    return cursorDate.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }, [calMode, cursorDate]);

  const monthCells = useMemo(() => {
    const first = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 1);
    const gridStart = startOfWeekMonday(first);
    return Array.from({ length: 42 }, (_, i) => {
      const date = addDays(gridStart, i);
      return {
        date,
        key: toDateKey(date),
        inCurrentMonth: date.getMonth() === cursorDate.getMonth(),
      };
    });
  }, [cursorDate]);

  const timeColumns = useMemo(() => {
    if (calMode === 'day') {
      return [{ date: cursorDate, key: toDateKey(cursorDate) }];
    }
    const start = startOfWeekMonday(cursorDate);
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(start, i);
      return { date, key: toDateKey(date) };
    });
  }, [calMode, cursorDate]);

  return (
    <div className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-hidden">
      {/* Top Bar: Navigation + Period + View Switcher */}
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={handleBack}
              title="Previous"
              className="p-1.5 rounded-md text-slate-600 hover:bg-white hover:text-slate-900 hover:shadow-2xs transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="px-2.5 py-1 rounded-md text-xs font-semibold text-slate-700 hover:bg-white hover:text-slate-900 hover:shadow-2xs transition cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handleNext}
              title="Next"
              className="p-1.5 rounded-md text-slate-600 hover:bg-white hover:text-slate-900 hover:shadow-2xs transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <h3 className="text-base font-semibold text-slate-900 tracking-tight">
            {headerLabel}
          </h3>
        </div>

        {/* Segmented Month / Week / Day Control */}
        <div className="inline-flex items-center rounded-lg bg-slate-100 p-1 border border-slate-200/80">
          {[
            { id: 'month', label: 'Month' },
            { id: 'week', label: 'Week' },
            { id: 'day', label: 'Day' },
          ].map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setCalMode(mode.id)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                calMode === mode.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Category Filter Strip */}
      <div className="px-5 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
          <Filter className="w-3 h-3" /> Cadence
        </span>

        {CATEGORY_CONFIG.map((cat) => {
          const isSelected = activeFilters.includes(cat.key);
          const isDimmed = activeFilters.length > 0 && !isSelected;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => toggleFilter(cat.key)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium transition cursor-pointer ${
                isSelected
                  ? `${cat.chipActive} ring-1 ring-slate-900/10 font-semibold`
                  : isDimmed
                  ? 'bg-white text-slate-400 border-slate-200 opacity-60 hover:opacity-100'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${cat.dot}`} />
              <span>{cat.label}</span>
              <span className="text-[10px] font-mono opacity-70">
                {categoryCounts[cat.key] || 0}
              </span>
            </button>
          );
        })}

        {activeFilters.length > 0 && (
          <button
            type="button"
            onClick={() => setActiveFilters([])}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer ml-auto"
          >
            <RotateCcw className="w-3 h-3" /> Clear
          </button>
        )}
      </div>

      {/* MONTH VIEW */}
      {calMode === 'month' && (
        <div>
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {WEEKDAYS.map((day, idx) => (
              <div
                key={day}
                className={`px-3 py-2 text-left border-r last:border-r-0 border-slate-200 ${
                  idx >= 5 ? 'text-slate-400' : ''
                }`}
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
            {monthCells.map((cell) => {
              const dayItems = meetingsByDate[cell.key] || [];
              const isToday = cell.key === todayKey;
              const weekend = isWeekend(cell.date);

              return (
                <div
                  key={cell.key}
                  onClick={() => {
                    setCursorDate(cell.date);
                    setCalMode('day');
                  }}
                  className={`min-h-[112px] p-2 flex flex-col gap-1.5 transition cursor-pointer ${
                    !cell.inCurrentMonth
                      ? 'bg-slate-50/80 text-slate-400'
                      : weekend
                      ? 'bg-slate-50/40 hover:bg-slate-50'
                      : 'bg-white hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-semibold w-6 h-6 rounded-full flex items-center justify-center ${
                        isToday
                          ? 'bg-slate-900 text-white'
                          : cell.inCurrentMonth
                          ? 'text-slate-700'
                          : 'text-slate-400'
                      }`}
                    >
                      {cell.date.getDate()}
                    </span>
                    {dayItems.length > 0 && (
                      <span className="text-[10px] font-mono text-slate-400">
                        {dayItems.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    {dayItems.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectMeeting?.(m.id);
                        }}
                        className={`w-full text-left px-2 py-1 rounded-md border border-l-[3px] text-[11px] leading-tight truncate transition cursor-pointer ${
                          m._meta.card
                        } ${selectedMeetingId === m.id ? 'ring-2 ring-slate-900 ring-offset-1' : ''}`}
                        title={`${formatMinutesToHHMM(m._startMin)} ${m.meetingCode} — ${m.title}`}
                      >
                        <span className="font-mono font-bold mr-1 opacity-80">
                          {formatMinutesToHHMM(m._startMin)}
                        </span>
                        <span className={m._meta.strikeTitle ? 'line-through' : 'font-medium'}>
                          {m.meetingCode} · {m.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* WEEK & DAY VIEW (24-Hour Vertical Time Grid) */}
      {(calMode === 'week' || calMode === 'day') && (
        <div className="flex flex-col">
          {/* Sticky Day Header */}
          <div className="flex border-b border-slate-200 bg-slate-50/90">
            <div className="w-16 shrink-0 border-r border-slate-200 py-2.5 text-center text-[10px] font-mono font-semibold text-slate-400 flex items-end justify-center">
              IST
            </div>
            <div
              className={`flex-1 grid ${
                calMode === 'week' ? 'grid-cols-7' : 'grid-cols-1'
              } divide-x divide-slate-200`}
            >
              {timeColumns.map(({ date, key }) => {
                const isToday = key === todayKey;
                return (
                  <div
                    key={key}
                    onClick={() => {
                      if (calMode === 'week') {
                        setCursorDate(date);
                        setCalMode('day');
                      }
                    }}
                    className={`py-2 px-3 flex items-center justify-center gap-2 transition ${
                      calMode === 'week' ? 'cursor-pointer hover:bg-slate-100/80' : ''
                    } ${isToday ? 'bg-slate-900/5' : ''}`}
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {date.toLocaleDateString('en-US', { weekday: 'short' })}
                    </span>
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                        isToday ? 'bg-slate-900 text-white' : 'text-slate-900'
                      }`}
                    >
                      {date.getDate()}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Scrollable 24-Hour Time Grid */}
          <div ref={timeGridRef} className="max-h-[620px] overflow-y-auto flex relative bg-white">
            {/* Left 24-Hour Axis */}
            <div className="w-16 shrink-0 border-r border-slate-200 bg-slate-50/40 select-none">
              {HOURS.map((hour) => (
                <div
                  key={hour}
                  style={{ height: `${HOUR_HEIGHT}px` }}
                  className="border-b border-slate-100 pr-2.5 text-right"
                >
                  <span className="text-[11px] font-mono text-slate-400 leading-none block pt-1">
                    {formatHourLabel(hour)}
                  </span>
                </div>
              ))}
            </div>

            {/* Day Columns */}
            <div
              className={`flex-1 grid ${
                calMode === 'week' ? 'grid-cols-7' : 'grid-cols-1'
              } divide-x divide-slate-200 relative`}
              style={{ height: `${24 * HOUR_HEIGHT}px` }}
            >
              {timeColumns.map(({ date, key }) => {
                const dayItems = meetingsByDate[key] || [];
                const isToday = key === todayKey;
                const weekend = isWeekend(date);

                return (
                  <div
                    key={key}
                    className={`relative ${
                      isToday ? 'bg-indigo-50/20' : weekend ? 'bg-slate-50/40' : 'bg-white'
                    }`}
                  >
                    {HOURS.map((hour) => (
                      <div
                        key={hour}
                        style={{ height: `${HOUR_HEIGHT}px` }}
                        className="border-b border-slate-200/75 relative"
                      >
                        <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-100 pointer-events-none" />
                      </div>
                    ))}

                    {/* Current-Time Indicator */}
                    {isToday && (
                      <div
                        style={{ top: `${(currentMinutes / 60) * HOUR_HEIGHT}px` }}
                        className="absolute inset-x-0 z-20 pointer-events-none flex items-center"
                      >
                        <span className="w-2 h-2 rounded-full bg-rose-500 -ml-1 ring-2 ring-white" />
                        <div className="flex-1 h-[1.5px] bg-rose-500" />
                      </div>
                    )}

                    {/* Left-Accent Meeting Cards */}
                    {dayItems.map((m) => {
                      const topPx = (m._startMin / 60) * HOUR_HEIGHT;
                      const heightPx = Math.max(((m._endMin - m._startMin) / 60) * HOUR_HEIGHT, 36);

                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onSelectMeeting?.(m.id)}
                          style={{ top: `${topPx}px`, height: `${heightPx}px` }}
                          className={`absolute left-1 right-1 z-10 rounded-md border border-l-[3px] px-2 py-1 text-left overflow-hidden shadow-2xs transition cursor-pointer ${
                            m._meta.card
                          } ${selectedMeetingId === m.id ? 'ring-2 ring-slate-900' : ''}`}
                          title={`${m.meetingCode}: ${m.title}`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px] font-mono opacity-75 leading-tight">
                            <span>
                              {formatMinutesToHHMM(m._startMin)}–{formatMinutesToHHMM(m._endMin)}
                            </span>
                            <span className="uppercase font-sans font-semibold text-[9px]">
                              {m._meta.label.split(' ')[0]}
                            </span>
                          </div>
                          <div
                            className={`text-[11px] font-semibold leading-tight truncate mt-0.5 ${
                              m._meta.strikeTitle ? 'line-through' : ''
                            }`}
                          >
                            {m.meetingCode} · {m.title}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
