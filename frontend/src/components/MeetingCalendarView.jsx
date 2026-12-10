import { useEffect, useMemo, useRef, useState } from 'react';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_HEIGHT = 56;

const LEGEND_ITEMS = [
  { key: 'DAILY', label: 'Daily', dot: 'bg-blue-500', pill: 'bg-blue-600 text-white border-blue-700' },
  { key: 'WEEKLY', label: 'Weekly', dot: 'bg-emerald-500', pill: 'bg-emerald-600 text-white border-emerald-700' },
  { key: 'MONTHLY', label: 'Monthly', dot: 'bg-amber-500', pill: 'bg-amber-500 text-white border-amber-600' },
  { key: 'QUARTERLY', label: 'Quarterly', dot: 'bg-purple-800', pill: 'bg-purple-800 text-white border-purple-900' },
  { key: 'ADHOC', label: 'Adhoc', dot: 'bg-pink-700', pill: 'bg-pink-700 text-white border-pink-800' },
  { key: 'CANCELLED', label: 'Closed / Cancelled', dot: 'bg-red-600', pill: 'bg-red-600 text-white border-red-700' },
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

function startOfWeekSunday(date) {
  return addDays(date, -date.getDay());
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
  if (type === 'DAILY') return 'DAILY';
  if (type === 'WEEKLY') return 'WEEKLY';
  if (type === 'MONTHLY') return 'MONTHLY';
  if (type === 'QUARTERLY') return 'QUARTERLY';
  if (type === 'ADHOC') return 'ADHOC';
  return 'WEEKLY';
}

function getCategoryStyle(meeting) {
  const key = resolveCategoryKey(meeting);
  return LEGEND_ITEMS.find((item) => item.key === key) || LEGEND_ITEMS[1];
}

export default function MeetingCalendarView({
  meetings = [],
  selectedMeetingId,
  onSelectMeeting,
}) {
  const [calMode, setCalMode] = useState('month'); // 'month' | 'week' | 'day'
  const [cursorDate, setCursorDate] = useState(() => toLocalMidnight(new Date()));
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

  const meetingsByDate = useMemo(() => {
    const map = {};
    for (const m of meetings) {
      const key = (m.meetingDate || '').slice(0, 10);
      if (!key) continue;
      if (!map[key]) map[key] = [];
      const indexInDay = map[key].length;
      const defaultStart = (9 + indexInDay) * 60;
      const startMin = parseTimeToMinutes(m.startTime, defaultStart);
      const endMin = parseTimeToMinutes(m.endTime, startMin + 60);
      map[key].push({
        ...m,
        _startMin: startMin,
        _endMin: Math.max(endMin, startMin + 30),
        _style: getCategoryStyle(m),
      });
    }
    return map;
  }, [meetings]);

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
      const start = startOfWeekSunday(cursorDate);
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
    const gridStart = startOfWeekSunday(first);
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
    const start = startOfWeekSunday(cursorDate);
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(start, i);
      return { date, key: toDateKey(date) };
    });
  }, [calMode, cursorDate]);

  return (
    <div className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-hidden">
      {/* Top Header & Legend */}
      <div className="bg-slate-100/90 border-b border-slate-200 px-6 pt-5 pb-4 text-center space-y-3">
        <h2 className="text-lg font-bold text-blue-600 tracking-tight">
          Meeting Calendar View
        </h2>

        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-slate-700">
          {LEGEND_ITEMS.map((item) => (
            <div key={item.key} className="inline-flex items-center gap-1.5">
              <span className={`w-3.5 h-3.5 rounded-[3px] inline-block ${item.dot}`} />
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Navigation Toolbar */}
      <div className="px-4 py-2.5 bg-white border-b border-slate-200 grid grid-cols-1 sm:grid-cols-3 items-center gap-3">
        <div className="inline-flex rounded-md border border-slate-300 bg-white overflow-hidden justify-self-start">
          <button
            type="button"
            onClick={handleToday}
            className="px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border-r border-slate-300 transition cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={handleBack}
            className="px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border-r border-slate-300 transition cursor-pointer"
          >
            Back
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            Next
          </button>
        </div>

        <div className="text-center text-sm font-semibold text-slate-900">
          {headerLabel}
        </div>

        <div className="inline-flex rounded-md border border-slate-300 bg-white overflow-hidden justify-self-end">
          {[
            { id: 'month', label: 'Month' },
            { id: 'week', label: 'Week' },
            { id: 'day', label: 'Day' },
          ].map((mode, idx) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setCalMode(mode.id)}
              className={`px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                idx < 2 ? 'border-r border-slate-300' : ''
              } ${
                calMode === mode.id
                  ? 'bg-slate-200 text-slate-900 font-semibold shadow-inner'
                  : 'bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* MONTH VIEW */}
      {calMode === 'month' && (
        <div>
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            {WEEKDAYS.map((day) => (
              <div key={day} className="px-3 py-2 text-center border-r last:border-r-0 border-slate-200">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
            {monthCells.map((cell) => {
              const dayItems = meetingsByDate[cell.key] || [];
              const isToday = cell.key === todayKey;

              return (
                <div
                  key={cell.key}
                  onClick={() => {
                    setCursorDate(cell.date);
                    setCalMode('day');
                  }}
                  className={`min-h-[108px] p-2 flex flex-col gap-1 transition cursor-pointer ${
                    isToday
                      ? 'bg-blue-50/40'
                      : cell.inCurrentMonth
                      ? 'bg-white hover:bg-slate-50'
                      : 'bg-slate-50/70 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-semibold w-6 h-6 rounded-full flex items-center justify-center ${
                        isToday
                          ? 'bg-blue-600 text-white'
                          : cell.inCurrentMonth
                          ? 'text-slate-700'
                          : 'text-slate-400'
                      }`}
                    >
                      {cell.date.getDate()}
                    </span>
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
                        className={`w-full text-left px-1.5 py-1 rounded border text-[11px] leading-tight truncate transition cursor-pointer ${
                          m._style.pill
                        } ${selectedMeetingId === m.id ? 'ring-2 ring-slate-900 ring-offset-1' : 'hover:opacity-90'}`}
                        title={`${formatMinutesToHHMM(m._startMin)}–${formatMinutesToHHMM(m._endMin)} ${m.meetingCode} - ${m.title}`}
                      >
                        <span className="font-mono font-bold mr-1">{formatMinutesToHHMM(m._startMin)}</span>
                        <span>{m.meetingCode}</span>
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
          <div className="flex border-b border-slate-200 bg-slate-50">
            <div className="w-16 shrink-0 border-r border-slate-200 py-2 text-center text-[10px] font-semibold text-slate-400 flex items-end justify-center">
              24h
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
                    className={`py-2 px-2 text-center transition ${
                      calMode === 'week' ? 'cursor-pointer hover:bg-slate-100' : ''
                    } ${isToday ? 'bg-blue-50/70' : ''}`}
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      {date.toLocaleDateString('en-US', { weekday: 'short' })}
                    </div>
                    <div
                      className={`mt-0.5 inline-flex items-center justify-center w-7 h-7 rounded-full text-sm font-bold ${
                        isToday ? 'bg-blue-600 text-white' : 'text-slate-900'
                      }`}
                    >
                      {date.getDate()}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div ref={timeGridRef} className="max-h-[620px] overflow-y-auto flex relative bg-white">
            <div className="w-16 shrink-0 border-r border-slate-200 bg-slate-50/40 select-none">
              {HOURS.map((hour) => (
                <div
                  key={hour}
                  style={{ height: `${HOUR_HEIGHT}px` }}
                  className="relative border-b border-slate-100 pr-2 text-right"
                >
                  <span className="text-[11px] font-mono text-slate-500 leading-none block pt-1">
                    {formatHourLabel(hour)}
                  </span>
                </div>
              ))}
            </div>

            <div
              className={`flex-1 grid ${
                calMode === 'week' ? 'grid-cols-7' : 'grid-cols-1'
              } divide-x divide-slate-200 relative`}
              style={{ height: `${24 * HOUR_HEIGHT}px` }}
            >
              {timeColumns.map(({ key }) => {
                const dayItems = meetingsByDate[key] || [];
                const isToday = key === todayKey;

                return (
                  <div key={key} className={`relative ${isToday ? 'bg-blue-50/20' : ''}`}>
                    {HOURS.map((hour) => (
                      <div
                        key={hour}
                        style={{ height: `${HOUR_HEIGHT}px` }}
                        className="border-b border-slate-200/80 relative"
                      >
                        <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-100 pointer-events-none" />
                      </div>
                    ))}

                    {isToday && (
                      <div
                        style={{ top: `${(currentMinutes / 60) * HOUR_HEIGHT}px` }}
                        className="absolute inset-x-0 z-20 pointer-events-none flex items-center"
                      >
                        <span className="w-2 h-2 rounded-full bg-red-600 -ml-1" />
                        <div className="flex-1 h-[2px] bg-red-600" />
                      </div>
                    )}

                    {dayItems.map((m) => {
                      const topPx = (m._startMin / 60) * HOUR_HEIGHT;
                      const heightPx = Math.max(((m._endMin - m._startMin) / 60) * HOUR_HEIGHT, 32);

                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onSelectMeeting?.(m.id)}
                          style={{ top: `${topPx}px`, height: `${heightPx}px` }}
                          className={`absolute left-1 right-1 z-10 rounded-md border px-2 py-1 text-left overflow-hidden shadow-xs transition cursor-pointer ${
                            m._style.pill
                          } ${selectedMeetingId === m.id ? 'ring-2 ring-slate-900' : 'hover:opacity-95'}`}
                          title={`${m.meetingCode}: ${m.title}`}
                        >
                          <div className="text-[10px] font-mono opacity-90 leading-tight">
                            {formatMinutesToHHMM(m._startMin)} – {formatMinutesToHHMM(m._endMin)}
                          </div>
                          <div className="text-[11px] font-semibold leading-tight truncate">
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
