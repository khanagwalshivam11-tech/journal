import React, { useState, useEffect } from "react";
import { X } from "lucide-react";
import {
  CalendarEventItem,
  CalendarItemKind,
  CommandCategory,
  CommandGoal,
  CommandTask,
  IdeaCategory,
  IdeaNote,
  PlanLevel,
  PriorityLevel,
} from "../../types";
import {
  COMMAND_CATEGORIES,
  PRIORITY_LEVELS,
  createUid,
  getMonthKey,
  getTodayStr,
  getWeekBounds,
} from "../../utils/commandCenterStorage";
import { CommandThemeTokens } from "./theme";

export type QuickCaptureTab = "task" | "goal" | "event" | "idea";

const IDEA_CATEGORIES: IdeaCategory[] = [
  "Trading",
  "Strategy",
  "Business",
  "Finance",
  "Learning",
  "Personal",
  "Future Plan",
  "Other",
];

interface QuickCaptureModalProps {
  isOpen: boolean;
  initialTab?: QuickCaptureTab;
  goals: CommandGoal[];
  theme: CommandThemeTokens;
  onClose: () => void;
  onAddTask: (task: CommandTask) => void;
  onAddGoal: (goal: CommandGoal) => void;
  onAddEvent: (event: CalendarEventItem) => void;
  onAddIdea: (idea: IdeaNote) => void;
}

export const QuickCaptureModal: React.FC<QuickCaptureModalProps> = ({
  isOpen,
  initialTab = "task",
  goals,
  theme,
  onClose,
  onAddTask,
  onAddGoal,
  onAddEvent,
  onAddIdea,
}) => {
  const [tab, setTab] = useState<QuickCaptureTab>(initialTab);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<CommandCategory>("Trading");
  const [ideaCategory, setIdeaCategory] = useState<IdeaCategory>("Trading");
  const [priority, setPriority] = useState<PriorityLevel>("Medium");
  const [date, setDate] = useState(getTodayStr());
  const [time, setTime] = useState("");
  const [planLevel, setPlanLevel] = useState<PlanLevel>("month");
  const [parentGoalId, setParentGoalId] = useState<string>("");
  const [eventKind, setEventKind] = useState<CalendarItemKind>("event");
  const [pinned, setPinned] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setTitle("");
      setDescription("");
      setDate(getTodayStr());
      setTime("");
      setPriority("Medium");
      setParentGoalId("");
      setPinned(false);
      setError("");
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "10px 12px",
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please enter a title.");
      return;
    }
    const nowIso = new Date().toISOString();

    if (tab === "task") {
      const bounds = getWeekBounds(date || getTodayStr());
      onAddTask({
        id: createUid("task"),
        title: title.trim(),
        description: description.trim(),
        priority,
        dueDate: date || getTodayStr(),
        completed: false,
        parentGoalId: parentGoalId || null,
        category,
        weekStartDate: bounds.start,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    } else if (tab === "goal") {
      const target = date || getTodayStr();
      onAddGoal({
        id: createUid("goal"),
        level: planLevel,
        title: title.trim(),
        description: description.trim(),
        category,
        targetDate: target,
        priority,
        parentGoalId: parentGoalId || null,
        milestones: [],
        manualProgress: 0,
        completed: false,
        monthKey: getMonthKey(target),
        weekStartDate: getWeekBounds(target).start,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    } else if (tab === "event") {
      onAddEvent({
        id: createUid("evt"),
        title: title.trim(),
        description: description.trim(),
        date: date || getTodayStr(),
        time: time.trim() || undefined,
        category,
        priority,
        kind: eventKind,
        completed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    } else if (tab === "idea") {
      onAddIdea({
        id: createUid("idea"),
        title: title.trim(),
        description: description.trim(),
        category: ideaCategory,
        pinned,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    onClose();
  };

  return (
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
      onClick={onClose}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "520px",
          background: theme.surfaceElevated,
          border: `1px solid ${theme.borderStrong}`,
          borderRadius: "16px",
          boxShadow: theme.shadow,
          padding: "22px",
          color: theme.text,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "16px",
          }}
        >
          <h3 className="tj-display" style={{ margin: 0, fontSize: "17px", fontWeight: 700 }}>
            Quick Capture
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="tj-focus-visible"
            style={{
              background: "transparent",
              border: "none",
              color: theme.muted,
              cursor: "pointer",
              padding: "6px",
              borderRadius: "8px",
              display: "flex",
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* 4 Capture Type Tabs */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: "4px",
            padding: "4px",
            background: theme.surfaceSubtle,
            borderRadius: "10px",
            border: `1px solid ${theme.border}`,
            marginBottom: "18px",
          }}
        >
          {(
            [
              { id: "task", label: "Task" },
              { id: "goal", label: "Goal" },
              { id: "event", label: "Event" },
              { id: "idea", label: "Idea" },
            ] as Array<{ id: QuickCaptureTab; label: string }>
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setError("");
                }}
                className="tj-focus-visible"
                style={{
                  padding: "7px 8px",
                  borderRadius: "7px",
                  border: "none",
                  background: active ? theme.surface : "transparent",
                  color: active ? theme.text : theme.muted,
                  fontWeight: active ? 600 : 500,
                  fontSize: "12.5px",
                  cursor: "pointer",
                  boxShadow: active ? "0 1px 3px rgba(0,0,0,0.12)" : "none",
                  whiteSpace: "nowrap",
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div>
            <label style={labelStyle}>Title</label>
            <input
              type="text"
              style={inputStyle}
              placeholder={
                tab === "task"
                  ? "e.g. Backtest NY open liquidity sweeps"
                  : tab === "goal"
                  ? "e.g. Reach $250k funded allocation"
                  : tab === "event"
                  ? "e.g. FOMC Interest Rate Decision"
                  : "e.g. Automated pre-market checklist app"
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
          </div>

          <div>
            <label style={labelStyle}>Description / Notes</label>
            <textarea
              rows={2}
              style={{ ...inputStyle, resize: "vertical" }}
              placeholder="Optional context or measurable details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {tab === "goal" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={labelStyle}>Planning Level</label>
                <select
                  style={inputStyle}
                  value={planLevel}
                  onChange={(e) => setPlanLevel(e.target.value as PlanLevel)}
                >
                  <option value="year">One Year Plan</option>
                  <option value="six_month">Six Month Plan</option>
                  <option value="month">Monthly Plan</option>
                  <option value="week">Weekly Plan</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Target Date</label>
                <input
                  type="date"
                  style={inputStyle}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
            </div>
          )}

          {tab === "task" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={labelStyle}>Due Date</label>
                <input
                  type="date"
                  style={inputStyle}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div>
                <label style={labelStyle}>Priority</label>
                <select
                  style={inputStyle}
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                >
                  {PRIORITY_LEVELS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {tab === "event" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
              <div>
                <label style={labelStyle}>Type</label>
                <select
                  style={inputStyle}
                  value={eventKind}
                  onChange={(e) => setEventKind(e.target.value as CalendarItemKind)}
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
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div>
                <label style={labelStyle}>Time (optional)</label>
                <input
                  type="time"
                  style={inputStyle}
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </div>
            </div>
          )}

          {tab !== "idea" ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={labelStyle}>Category</label>
                <select
                  style={inputStyle}
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CommandCategory)}
                >
                  {COMMAND_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {(tab === "task" || tab === "goal") && (
                <div>
                  <label style={labelStyle}>Connect to Parent Goal</label>
                  <select
                    style={inputStyle}
                    value={parentGoalId}
                    onChange={(e) => setParentGoalId(e.target.value)}
                  >
                    <option value="">None (Standalone)</option>
                    {goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title} ({g.level.replace("_", " ")})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {tab === "event" && (
                <div>
                  <label style={labelStyle}>Priority</label>
                  <select
                    style={inputStyle}
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                  >
                    {PRIORITY_LEVELS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Idea Category</label>
                <select
                  style={inputStyle}
                  value={ideaCategory}
                  onChange={(e) => setIdeaCategory(e.target.value as IdeaCategory)}
                >
                  {IDEA_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "13px",
                  color: theme.textSecondary,
                  cursor: "pointer",
                  marginTop: "18px",
                }}
              >
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                />
                Pin to top
              </label>
            </div>
          )}

          {error && (
            <div style={{ fontSize: "12.5px", color: theme.danger }}>{error}</div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
            <button
              type="button"
              onClick={onClose}
              className="tj-focus-visible"
              style={{
                padding: "9px 16px",
                borderRadius: "8px",
                background: "transparent",
                border: `1px solid ${theme.borderStrong}`,
                color: theme.textSecondary,
                fontSize: "13px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="tj-focus-visible"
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
              Save {tab === "task" ? "Task" : tab === "goal" ? "Goal" : tab === "event" ? "Event" : "Note"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
