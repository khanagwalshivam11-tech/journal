import React, { useState, useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Clock,
  CheckCircle2,
  Circle,
  Pencil,
  Trash2,
  Target,
} from "lucide-react";
import {
  CalendarEventItem,
  CalendarItemKind,
  CommandCategory,
  CommandCenterData,
  PlanLevel,
  PriorityLevel,
} from "../../types";
import {
  COMMAND_CATEGORIES,
  PRIORITY_LEVELS,
  SynchronizedDeadlineItem,
  createUid,
  formatLongDate,
  getSynchronizedDeadlines,
  getTodayStr,
  getWeekBounds,
  parseLocalDate,
  toLocalDateStr,
} from "../../utils/commandCenterStorage";
import { CommandThemeTokens, getCategoryColor, getPriorityColor } from "./theme";

type CalendarViewMode = "month" | "week" | "day";

interface AppleCalendarProps {
  data: CommandCenterData;
  theme: CommandThemeTokens;
  onSaveEvent: (ev: CalendarEventItem) => void;
  onDeleteEvent: (id: string) => void;
  onToggleTask: (taskId: string) => void;
  onJumpToPlanning: (level?: PlanLevel) => void;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type CalendarEntryUnion =
  | { type: "event"; event: CalendarEventItem; sortTime: string }
  | { type: "deadline"; deadline: SynchronizedDeadlineItem; sortTime: string };

export const AppleCalendar: React.FC<AppleCalendarProps> = ({
  data,
  theme,
  onSaveEvent,
  onDeleteEvent,
  onToggleTask,
  onJumpToPlanning,
}) => {
  const todayStr = getTodayStr();
  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [cursorDate, setCursorDate] = useState<string>(todayStr);
  const [showDeadlines, setShowDeadlines] = useState<boolean>(true);

  // Create / Edit Event Modal
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEventItem | null>(null);
  const [fTitle, setFTitle] = useState("");
  const [fDesc, setFDesc] = useState("");
  const [fDate, setFDate] = useState(todayStr);
  const [fTime, setFTime] = useState("");
  const [fCategory, setFCategory] = useState<CommandCategory>("Trading");
  const [fPriority, setFPriority] = useState<PriorityLevel>("Medium");
  const [fKind, setFKind] = useState<CalendarItemKind>("event");
  const [fError, setFError] = useState("");

  // Inspect Details Modal (Event or Deadline)
  const [inspectEvent, setInspectEvent] = useState<CalendarEventItem | null>(null);
  const [inspectDeadline, setInspectDeadline] = useState<SynchronizedDeadlineItem | null>(null);

  const cursorObj = useMemo(() => parseLocalDate(cursorDate), [cursorDate]);
  const cursorYear = cursorObj.getFullYear();
  const cursorMonth = cursorObj.getMonth();

  const synchronizedDeadlines = useMemo(
    () => (showDeadlines ? getSynchronizedDeadlines(data) : []),
    [data, showDeadlines]
  );

  // Index all calendar items by YYYY-MM-DD
  const entriesByDate = useMemo(() => {
    const map: Record<string, CalendarEntryUnion[]> = {};
    const pushItem = (date: string, item: CalendarEntryUnion) => {
      if (!map[date]) map[date] = [];
      map[date].push(item);
    };

    data.events.forEach((ev) => {
      pushItem(ev.date, {
        type: "event",
        event: ev,
        sortTime: ev.time || "99:99",
      });
    });

    synchronizedDeadlines.forEach((dl) => {
      pushItem(dl.date, {
        type: "deadline",
        deadline: dl,
        sortTime: "00:00",
      });
    });

    Object.keys(map).forEach((k) => {
      map[k].sort((a, b) => a.sortTime.localeCompare(b.sortTime));
    });

    return map;
  }, [data.events, synchronizedDeadlines]);

  // Navigation handlers
  const handlePrev = () => {
    const d = parseLocalDate(cursorDate);
    if (viewMode === "month") {
      setCursorDate(toLocalDateStr(new Date(d.getFullYear(), d.getMonth() - 1, 1)));
    } else if (viewMode === "week") {
      d.setDate(d.getDate() - 7);
      setCursorDate(toLocalDateStr(d));
    } else {
      d.setDate(d.getDate() - 1);
      setCursorDate(toLocalDateStr(d));
    }
  };

  const handleNext = () => {
    const d = parseLocalDate(cursorDate);
    if (viewMode === "month") {
      setCursorDate(toLocalDateStr(new Date(d.getFullYear(), d.getMonth() + 1, 1)));
    } else if (viewMode === "week") {
      d.setDate(d.getDate() + 7);
      setCursorDate(toLocalDateStr(d));
    } else {
      d.setDate(d.getDate() + 1);
      setCursorDate(toLocalDateStr(d));
    }
  };

  const handleToday = () => {
    setCursorDate(todayStr);
  };

  // Modal helpers
  const openCreateModal = (dateStr: string, timeStr = "") => {
    setEditingEvent(null);
    setFTitle("");
    setFDesc("");
    setFDate(dateStr);
    setFTime(timeStr);
    setFCategory("Trading");
    setFPriority("Medium");
    setFKind("event");
    setFError("");
    setEventModalOpen(true);
  };

  const openEditModal = (ev: CalendarEventItem) => {
    setInspectEvent(null);
    setEditingEvent(ev);
    setFTitle(ev.title);
    setFDesc(ev.description);
    setFDate(ev.date);
    setFTime(ev.time || "");
    setFCategory(ev.category);
    setFPriority(ev.priority);
    setFKind(ev.kind);
    setFError("");
    setEventModalOpen(true);
  };

  const handleEventSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim()) {
      setFError("Title is required.");
      return;
    }
    const nowIso = new Date().toISOString();
    const item: CalendarEventItem = editingEvent
      ? {
          ...editingEvent,
          title: fTitle.trim(),
          description: fDesc.trim(),
          date: fDate || todayStr,
          time: fTime.trim() || undefined,
          category: fCategory,
          priority: fPriority,
          kind: fKind,
          updatedAt: nowIso,
        }
      : {
          id: createUid("evt"),
          title: fTitle.trim(),
          description: fDesc.trim(),
          date: fDate || todayStr,
          time: fTime.trim() || undefined,
          category: fCategory,
          priority: fPriority,
          kind: fKind,
          completed: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
    onSaveEvent(item);
    setEventModalOpen(false);
  };

  // Month Grid Cells (6 rows x 7 cols = 42 cells)
  const monthGridCells = useMemo(() => {
    const firstDay = new Date(cursorYear, cursorMonth, 1);
    const startOffset = firstDay.getDay(); // 0=Sun
    const startDate = new Date(cursorYear, cursorMonth, 1 - startOffset);

    const cells: Array<{ dateStr: string; dayNum: number; isCurrentMonth: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      cells.push({
        dateStr: toLocalDateStr(d),
        dayNum: d.getDate(),
        isCurrentMonth: d.getMonth() === cursorMonth,
      });
    }
    return cells;
  }, [cursorYear, cursorMonth]);

  // Week Days (Sun..Sat containing cursorDate)
  const weekDays = useMemo(() => {
    const bounds = getWeekBounds(cursorDate);
    const mon = parseLocalDate(bounds.start);
    const arr: Array<{ dateStr: string; dateObj: Date }> = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(mon);
      d.setDate(mon.getDate() + i);
      arr.push({ dateStr: toLocalDateStr(d), dateObj: d });
    }
    return arr;
  }, [cursorDate]);

  const hoursList = useMemo(() => Array.from({ length: 17 }, (_, i) => i + 6), []); // 06:00 to 22:00

  const yearOptions = useMemo(() => {
    const base = new Date().getFullYear();
    const list: number[] = [];
    for (let y = base - 3; y <= base + 5; y++) list.push(y);
    return list;
  }, []);

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "9px 12px",
    borderRadius: "9px",
    border: `1px solid ${theme.borderStrong}`,
    background: theme.surfaceSubtle,
    color: theme.text,
    fontSize: "13.5px",
    outline: "none",
    fontFamily: "inherit",
    boxSizing: "border-box",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: "12px",
    fontWeight: 500,
    color: theme.muted,
    marginBottom: "5px",
  };

  const renderEntryChip = (entry: CalendarEntryUnion, compact = true) => {
    if (entry.type === "event") {
      const ev = entry.event;
      const catColor = getCategoryColor(ev.category, theme.mode);
      return (
        <button
          key={ev.id}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setInspectEvent(ev);
          }}
          className="tj-focus-visible"
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            padding: compact ? "3px 6px" : "6px 10px",
            borderRadius: "6px",
            border: "none",
            background: catColor.bg,
            color: catColor.text,
            fontSize: compact ? "11.5px" : "12.5px",
            fontWeight: 500,
            cursor: "pointer",
            textAlign: "left",
            textDecoration: ev.completed ? "line-through" : "none",
            opacity: ev.completed ? 0.65 : 1,
          }}
        >
          <span
            style={{
              width: "6px",
              height: "6px",
              borderRadius: "50%",
              background: catColor.dot,
              flexShrink: 0,
            }}
          />
          {ev.time && (
            <span className="tj-mono" style={{ fontSize: "10.5px", opacity: 0.85, flexShrink: 0 }}>
              {ev.time}
            </span>
          )}
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {ev.title}
          </span>
        </button>
      );
    }

    const dl = entry.deadline;
    const catColor = getCategoryColor(dl.category, theme.mode);
    return (
      <button
        key={dl.id}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setInspectDeadline(dl);
        }}
        className="tj-focus-visible"
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: "5px",
          padding: compact ? "3px 6px" : "6px 10px",
          borderRadius: "6px",
          border: `1px dashed ${catColor.dot}`,
          background: "transparent",
          color: theme.text,
          fontSize: compact ? "11px" : "12px",
          fontWeight: 500,
          cursor: "pointer",
          textAlign: "left",
          textDecoration: dl.completed ? "line-through" : "none",
          opacity: dl.completed ? 0.6 : 1,
        }}
      >
        <Target size={11} color={catColor.dot} style={{ flexShrink: 0 }} />
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {dl.title}
        </span>
      </button>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      {/* Calendar Top Controls Bar (Apple Calendar inspired) */}
      <div
        style={{
          background: theme.surface,
          border: `1px solid ${theme.border}`,
          borderRadius: "14px",
          padding: "16px 20px",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "14px",
        }}
      >
        {/* Left: Month/Year Title & Direct Selectors */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <button
              type="button"
              onClick={handlePrev}
              title="Previous"
              className="tj-focus-visible"
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                border: `1px solid ${theme.border}`,
                background: theme.surfaceSubtle,
                color: theme.text,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="tj-focus-visible"
              style={{
                height: "32px",
                padding: "0 12px",
                borderRadius: "8px",
                border: `1px solid ${theme.border}`,
                background: theme.surfaceSubtle,
                color: theme.text,
                fontSize: "12.5px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Today
            </button>
            <button
              type="button"
              onClick={handleNext}
              title="Next"
              className="tj-focus-visible"
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                border: `1px solid ${theme.border}`,
                background: theme.surfaceSubtle,
                color: theme.text,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <select
              aria-label="Select month"
              value={cursorMonth}
              onChange={(e) =>
                setCursorDate(toLocalDateStr(new Date(cursorYear, Number(e.target.value), 1)))
              }
              style={{
                padding: "6px 10px",
                borderRadius: "8px",
                border: `1px solid ${theme.border}`,
                background: theme.surfaceSubtle,
                color: theme.text,
                fontSize: "15px",
                fontWeight: 700,
                cursor: "pointer",
                fontFamily: "Sora, sans-serif",
              }}
            >
              {MONTH_NAMES.map((mName, idx) => (
                <option key={mName} value={idx}>
                  {mName}
                </option>
              ))}
            </select>

            <select
              aria-label="Select year"
              value={cursorYear}
              onChange={(e) =>
                setCursorDate(toLocalDateStr(new Date(Number(e.target.value), cursorMonth, 1)))
              }
              className="tj-mono"
              style={{
                padding: "6px 10px",
                borderRadius: "8px",
                border: `1px solid ${theme.border}`,
                background: theme.surfaceSubtle,
                color: theme.text,
                fontSize: "14px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Center/Right: View Switcher + Sync Toggle + New Event */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "12.5px",
              color: theme.textSecondary,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={showDeadlines}
              onChange={(e) => setShowDeadlines(e.target.checked)}
            />
            Sync plan deadlines
          </label>

          {/* Apple-style Segmented View Control */}
          <div
            style={{
              display: "flex",
              padding: "3px",
              borderRadius: "9px",
              background: theme.surfaceSubtle,
              border: `1px solid ${theme.border}`,
            }}
          >
            {(["month", "week", "day"] as CalendarViewMode[]).map((mode) => {
              const active = viewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className="tj-focus-visible"
                  style={{
                    padding: "5px 12px",
                    borderRadius: "7px",
                    border: "none",
                    background: active ? theme.surface : "transparent",
                    color: active ? theme.text : theme.muted,
                    fontSize: "12.5px",
                    fontWeight: active ? 600 : 500,
                    cursor: "pointer",
                    textTransform: "capitalize",
                    boxShadow: active ? "0 1px 3px rgba(0,0,0,0.12)" : "none",
                  }}
                >
                  {mode}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => openCreateModal(cursorDate)}
            className="tj-focus-visible"
            style={{
              padding: "8px 14px",
              borderRadius: "9px",
              background: theme.accent,
              color: "#fff",
              border: "none",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              whiteSpace: "nowrap",
            }}
          >
            <Plus size={15} /> New Event
          </button>
        </div>
      </div>

      {/* Category Color Legend */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "14px",
          flexWrap: "wrap",
          fontSize: "12px",
          color: theme.muted,
          padding: "0 4px",
        }}
      >
        {COMMAND_CATEGORIES.map((cat) => {
          const c = getCategoryColor(cat, theme.mode);
          return (
            <div key={cat} style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: c.dot }} />
              <span>{cat}</span>
            </div>
          );
        })}
        <span style={{ marginLeft: "auto", fontSize: "11.5px" }}>
          Click any date to create an event, task, or reminder
        </span>
      </div>

      {/* ================================================================= */}
      {/* VIEW 1: MONTH VIEW                                                */}
      {/* ================================================================= */}
      {viewMode === "month" && (
        <div
          style={{
            background: theme.surface,
            border: `1px solid ${theme.border}`,
            borderRadius: "16px",
            overflow: "hidden",
          }}
        >
          {/* Weekday Headers */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, 1fr)",
              borderBottom: `1px solid ${theme.border}`,
              background: theme.surfaceSubtle,
            }}
          >
            {WEEKDAY_SHORT.map((day) => (
              <div
                key={day}
                style={{
                  padding: "10px 8px",
                  textAlign: "center",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: theme.muted,
                }}
              >
                {day}
              </div>
            ))}
          </div>

          {/* 42-Cell Grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, 1fr)",
            }}
          >
            {monthGridCells.map((cell, idx) => {
              const isToday = cell.dateStr === todayStr;
              const isSelected = cell.dateStr === cursorDate;
              const dayEntries = entriesByDate[cell.dateStr] || [];
              const visibleEntries = dayEntries.slice(0, 3);
              const overflowCount = dayEntries.length - visibleEntries.length;

              return (
                <div
                  key={cell.dateStr}
                  onClick={() => {
                    setCursorDate(cell.dateStr);
                    openCreateModal(cell.dateStr);
                  }}
                  style={{
                    minHeight: "108px",
                    padding: "8px",
                    borderRight: (idx + 1) % 7 === 0 ? "none" : `1px solid ${theme.border}`,
                    borderBottom: idx >= 35 ? "none" : `1px solid ${theme.border}`,
                    background: isSelected ? theme.accentSoft : "transparent",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                    opacity: cell.isCurrentMonth ? 1 : 0.42,
                    transition: "background 0.12s ease",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span
                      className="tj-mono"
                      style={{
                        width: "26px",
                        height: "26px",
                        borderRadius: "50%",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "12.5px",
                        fontWeight: isToday ? 700 : 500,
                        background: isToday ? theme.accent : "transparent",
                        color: isToday ? "#ffffff" : theme.text,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {cell.dayNum}
                    </span>

                    {dayEntries.length > 0 && (
                      <div style={{ display: "flex", gap: "3px" }}>
                        {dayEntries.slice(0, 3).map((e) => {
                          const cat = e.type === "event" ? e.event.category : e.deadline.category;
                          return (
                            <span
                              key={e.type === "event" ? e.event.id : e.deadline.id}
                              style={{
                                width: "5px",
                                height: "5px",
                                borderRadius: "50%",
                                background: getCategoryColor(cat, theme.mode).dot,
                              }}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "3px", marginTop: "2px" }}>
                    {visibleEntries.map((entry) => renderEntryChip(entry, true))}
                    {overflowCount > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCursorDate(cell.dateStr);
                          setViewMode("day");
                        }}
                        style={{
                          background: "transparent",
                          border: "none",
                          padding: "2px 4px",
                          fontSize: "11px",
                          color: theme.muted,
                          textAlign: "left",
                          cursor: "pointer",
                        }}
                      >
                        +{overflowCount} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 2: WEEK VIEW                                                 */}
      {/* ================================================================= */}
      {viewMode === "week" && (
        <div
          style={{
            background: theme.surface,
            border: `1px solid ${theme.border}`,
            borderRadius: "16px",
            overflowX: "auto",
          }}
        >
          <div style={{ minWidth: "760px" }}>
            {/* Week Header Row */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "68px repeat(7, 1fr)",
                borderBottom: `1px solid ${theme.border}`,
                background: theme.surfaceSubtle,
              }}
            >
              <div style={{ padding: "10px 8px", fontSize: "11px", color: theme.muted, textAlign: "center" }}>
                All-Day
              </div>
              {weekDays.map(({ dateStr, dateObj }) => {
                const isToday = dateStr === todayStr;
                return (
                  <div
                    key={dateStr}
                    onClick={() => {
                      setCursorDate(dateStr);
                      openCreateModal(dateStr);
                    }}
                    style={{
                      padding: "10px 8px",
                      borderLeft: `1px solid ${theme.border}`,
                      textAlign: "center",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ fontSize: "11.5px", color: isToday ? theme.accent : theme.muted, fontWeight: 600 }}>
                      {dateObj.toLocaleDateString(undefined, { weekday: "short" })}
                    </div>
                    <div
                      className="tj-mono"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "28px",
                        height: "28px",
                        borderRadius: "50%",
                        marginTop: "3px",
                        background: isToday ? theme.accent : "transparent",
                        color: isToday ? "#fff" : theme.text,
                        fontSize: "13.5px",
                        fontWeight: 700,
                      }}
                    >
                      {dateObj.getDate()}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* All-Day & Deadlines Strip */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "68px repeat(7, 1fr)",
                borderBottom: `1px solid ${theme.borderStrong}`,
              }}
            >
              <div
                style={{
                  padding: "8px 6px",
                  fontSize: "11px",
                  color: theme.muted,
                  textAlign: "center",
                }}
              >
                Tasks / Due
              </div>
              {weekDays.map(({ dateStr }) => {
                const allDayItems = (entriesByDate[dateStr] || []).filter(
                  (item) => item.type === "deadline" || !item.event.time
                );
                return (
                  <div
                    key={dateStr}
                    onClick={() => openCreateModal(dateStr)}
                    style={{
                      padding: "6px",
                      borderLeft: `1px solid ${theme.border}`,
                      minHeight: "48px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "4px",
                      cursor: "pointer",
                    }}
                  >
                    {allDayItems.map((entry) => renderEntryChip(entry, true))}
                  </div>
                );
              })}
            </div>

            {/* Timed Hours Rows */}
            {hoursList.map((hour) => {
              const hourPrefix = String(hour).padStart(2, "0");
              return (
                <div
                  key={hour}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "68px repeat(7, 1fr)",
                    borderBottom: `1px solid ${theme.border}`,
                    minHeight: "48px",
                  }}
                >
                  <div
                    className="tj-mono"
                    style={{
                      padding: "6px 8px",
                      fontSize: "11px",
                      color: theme.muted,
                      textAlign: "right",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {hourPrefix}:00
                  </div>
                  {weekDays.map(({ dateStr }) => {
                    const timedItems = (entriesByDate[dateStr] || []).filter(
                      (item) =>
                        item.type === "event" &&
                        item.event.time &&
                        item.event.time.startsWith(hourPrefix + ":")
                    );
                    return (
                      <div
                        key={dateStr}
                        onClick={() => openCreateModal(dateStr, `${hourPrefix}:00`)}
                        style={{
                          padding: "4px",
                          borderLeft: `1px solid ${theme.border}`,
                          cursor: "pointer",
                          display: "flex",
                          flexDirection: "column",
                          gap: "3px",
                        }}
                      >
                        {timedItems.map((entry) => renderEntryChip(entry, true))}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 3: DAY VIEW                                                  */}
      {/* ================================================================= */}
      {viewMode === "day" && (
        <div
          style={{
            background: theme.surface,
            border: `1px solid ${theme.border}`,
            borderRadius: "16px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              paddingBottom: "14px",
              borderBottom: `1px solid ${theme.border}`,
              flexWrap: "wrap",
              gap: "10px",
            }}
          >
            <div>
              <h3 className="tj-display" style={{ margin: 0, fontSize: "18px", fontWeight: 700, color: theme.text }}>
                {formatLongDate(cursorDate)}
              </h3>
              <span style={{ fontSize: "12.5px", color: theme.muted }}>
                {(entriesByDate[cursorDate] || []).length} scheduled items & deadlines
              </span>
            </div>
            <button
              type="button"
              onClick={() => openCreateModal(cursorDate)}
              style={{
                padding: "7px 14px",
                borderRadius: "8px",
                background: theme.accentSoft,
                border: "none",
                color: theme.accentText,
                fontSize: "12.5px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              + Add to This Day
            </button>
          </div>

          {/* All-day events & planning deadlines */}
          {(() => {
            const allDay = (entriesByDate[cursorDate] || []).filter(
              (item) => item.type === "deadline" || !item.event.time
            );
            if (allDay.length === 0) return null;
            return (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <div style={{ fontSize: "12px", fontWeight: 600, color: theme.muted }}>
                  All-Day Events & Planning Deadlines
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "8px" }}>
                  {allDay.map((entry) => renderEntryChip(entry, false))}
                </div>
              </div>
            );
          })()}

          {/* Hourly Schedule */}
          <div style={{ borderTop: `1px solid ${theme.border}` }}>
            {hoursList.map((hour) => {
              const hourPrefix = String(hour).padStart(2, "0");
              const timedItems = (entriesByDate[cursorDate] || []).filter(
                (item) =>
                  item.type === "event" &&
                  item.event.time &&
                  item.event.time.startsWith(hourPrefix + ":")
              );
              return (
                <div
                  key={hour}
                  onClick={() => openCreateModal(cursorDate, `${hourPrefix}:00`)}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "72px 1fr",
                    borderBottom: `1px solid ${theme.border}`,
                    minHeight: "52px",
                    cursor: "pointer",
                  }}
                >
                  <div
                    className="tj-mono"
                    style={{
                      padding: "10px 12px 10px 0",
                      fontSize: "12px",
                      color: theme.muted,
                      textAlign: "right",
                      borderRight: `1px solid ${theme.border}`,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {hourPrefix}:00
                  </div>
                  <div style={{ padding: "8px 12px", display: "flex", flexDirection: "column", gap: "6px" }}>
                    {timedItems.map((entry) => renderEntryChip(entry, false))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CREATE / EDIT EVENT MODAL */}
      {eventModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: theme.modalOverlay,
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setEventModalOpen(false)}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "480px",
              background: theme.surfaceElevated,
              border: `1px solid ${theme.borderStrong}`,
              borderRadius: "16px",
              padding: "22px",
              boxShadow: theme.shadow,
              color: theme.text,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 className="tj-display" style={{ margin: 0, fontSize: "17px", fontWeight: 700 }}>
                {editingEvent ? "Edit Calendar Item" : "New Calendar Event / Reminder"}
              </h3>
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleEventSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={labelStyle}>Title</label>
                <input
                  type="text"
                  style={inputStyle}
                  placeholder="e.g. Weekly Trading Review & Plan"
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  autoFocus
                />
              </div>

              <div>
                <label style={labelStyle}>Description</label>
                <textarea
                  rows={2}
                  style={{ ...inputStyle, resize: "vertical" }}
                  placeholder="Optional details, agenda, or checklist..."
                  value={fDesc}
                  onChange={(e) => setFDesc(e.target.value)}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={labelStyle}>Type</label>
                  <select
                    style={inputStyle}
                    value={fKind}
                    onChange={(e) => setFKind(e.target.value as CalendarItemKind)}
                  >
                    <option value="event">Event</option>
                    <option value="task">Task</option>
                    <option value="reminder">Reminder</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Date</label>
                  <input
                    type="date"
                    style={inputStyle}
                    value={fDate}
                    onChange={(e) => setFDate(e.target.value)}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Time (optional)</label>
                  <input
                    type="time"
                    style={inputStyle}
                    value={fTime}
                    onChange={(e) => setFTime(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={labelStyle}>Category</label>
                  <select
                    style={inputStyle}
                    value={fCategory}
                    onChange={(e) => setFCategory(e.target.value as CommandCategory)}
                  >
                    {COMMAND_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Priority</label>
                  <select
                    style={inputStyle}
                    value={fPriority}
                    onChange={(e) => setFPriority(e.target.value as PriorityLevel)}
                  >
                    {PRIORITY_LEVELS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {fError && <div style={{ fontSize: "12.5px", color: theme.danger }}>{fError}</div>}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
                <button
                  type="button"
                  onClick={() => setEventModalOpen(false)}
                  style={{
                    padding: "9px 16px",
                    borderRadius: "8px",
                    background: "transparent",
                    border: `1px solid ${theme.borderStrong}`,
                    color: theme.textSecondary,
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    padding: "9px 18px",
                    borderRadius: "8px",
                    background: theme.accent,
                    border: "none",
                    color: "#fff",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {editingEvent ? "Save Changes" : "Add to Calendar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EVENT DETAILS MODAL */}
      {inspectEvent && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: theme.modalOverlay,
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setInspectEvent(null)}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "430px",
              background: theme.surfaceElevated,
              border: `1px solid ${theme.borderStrong}`,
              borderRadius: "16px",
              padding: "22px",
              boxShadow: theme.shadow,
              color: theme.text,
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
              <div>
                <div style={{ fontSize: "12px", color: getCategoryColor(inspectEvent.category, theme.mode).text, fontWeight: 600 }}>
                  {inspectEvent.category} · {inspectEvent.kind.toUpperCase()}
                </div>
                <h3 className="tj-display" style={{ margin: "4px 0 0", fontSize: "18px", fontWeight: 700 }}>
                  {inspectEvent.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectEvent(null)}
                style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", color: theme.textSecondary }}>
              <Clock size={15} color={theme.muted} />
              <span>
                {formatLongDate(inspectEvent.date)}
                {inspectEvent.time ? ` at ${inspectEvent.time}` : " · All day"}
              </span>
            </div>

            <div style={{ fontSize: "12.5px", color: getPriorityColor(inspectEvent.priority, theme.mode), fontWeight: 600 }}>
              Priority: {inspectEvent.priority}
            </div>

            {inspectEvent.description && (
              <p style={{ margin: 0, fontSize: "13.5px", lineHeight: 1.55, color: theme.textSecondary }}>
                {inspectEvent.description}
              </p>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderTop: `1px solid ${theme.border}`,
                paddingTop: "14px",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                onClick={() => {
                  onSaveEvent({
                    ...inspectEvent,
                    completed: !inspectEvent.completed,
                    updatedAt: new Date().toISOString(),
                  });
                  setInspectEvent({ ...inspectEvent, completed: !inspectEvent.completed });
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "7px 12px",
                  borderRadius: "8px",
                  border: `1px solid ${theme.borderStrong}`,
                  background: inspectEvent.completed ? theme.successSoft : theme.surfaceSubtle,
                  color: inspectEvent.completed ? theme.success : theme.text,
                  fontSize: "12.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {inspectEvent.completed ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                {inspectEvent.completed ? "Completed" : "Mark Complete"}
              </button>

              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  onClick={() => openEditModal(inspectEvent)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "7px 12px",
                    borderRadius: "8px",
                    border: `1px solid ${theme.borderStrong}`,
                    background: "transparent",
                    color: theme.text,
                    fontSize: "12.5px",
                    cursor: "pointer",
                  }}
                >
                  <Pencil size={13} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteEvent(inspectEvent.id);
                    setInspectEvent(null);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "7px 12px",
                    borderRadius: "8px",
                    border: "none",
                    background: theme.dangerSoft,
                    color: theme.danger,
                    fontSize: "12.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PLANNING DEADLINE DETAILS MODAL */}
      {inspectDeadline && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: theme.modalOverlay,
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setInspectDeadline(null)}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "430px",
              background: theme.surfaceElevated,
              border: `1px solid ${theme.borderStrong}`,
              borderRadius: "16px",
              padding: "22px",
              boxShadow: theme.shadow,
              color: theme.text,
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <div style={{ fontSize: "12px", color: theme.accentText, fontWeight: 600 }}>
                  Synced Planning Deadline · {inspectDeadline.levelLabel}
                </div>
                <h3 className="tj-display" style={{ margin: "4px 0 0", fontSize: "18px", fontWeight: 700 }}>
                  {inspectDeadline.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectDeadline(null)}
                style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ fontSize: "13px", color: theme.textSecondary }}>
              Target Date: {formatLongDate(inspectDeadline.date)}
            </div>

            {inspectDeadline.progressPct !== undefined && (
              <div className="tj-mono" style={{ fontSize: "13px", color: theme.text }}>
                Current Progress: {inspectDeadline.progressPct}%
              </div>
            )}

            {inspectDeadline.parentGoalTitle && (
              <div style={{ fontSize: "12.5px", color: theme.muted }}>
                Supports: {inspectDeadline.parentGoalTitle}
              </div>
            )}

            {inspectDeadline.description && (
              <p style={{ margin: 0, fontSize: "13.5px", color: theme.textSecondary, lineHeight: 1.5 }}>
                {inspectDeadline.description}
              </p>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderTop: `1px solid ${theme.border}`,
                paddingTop: "14px",
                gap: "10px",
              }}
            >
              {inspectDeadline.sourceType === "task" && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleTask(inspectDeadline.sourceId);
                    setInspectDeadline({
                      ...inspectDeadline,
                      completed: !inspectDeadline.completed,
                    });
                  }}
                  style={{
                    padding: "8px 14px",
                    borderRadius: "8px",
                    border: `1px solid ${theme.borderStrong}`,
                    background: inspectDeadline.completed ? theme.successSoft : theme.surfaceSubtle,
                    color: inspectDeadline.completed ? theme.success : theme.text,
                    fontSize: "12.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {inspectDeadline.completed ? "Completed" : "Mark Task Done"}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setInspectDeadline(null);
                  onJumpToPlanning();
                }}
                style={{
                  marginLeft: "auto",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  background: theme.accent,
                  border: "none",
                  color: "#fff",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Open in Planning System
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
