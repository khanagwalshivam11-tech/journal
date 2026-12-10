import React, { useState, useMemo } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  Link2,
  Pencil,
  Plus,
  Trash2,
  X,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import {
  CommandCategory,
  CommandCenterData,
  CommandGoal,
  CommandTask,
  GoalMilestone,
  PlanLevel,
  PriorityLevel,
} from "../../types";
import {
  COMMAND_CATEGORIES,
  PRIORITY_LEVELS,
  computeGoalProgress,
  computeLevelProgress,
  computeMonthProgress,
  createUid,
  formatShortDate,
  getMonthKey,
  getTodayStr,
  getWeekBounds,
} from "../../utils/commandCenterStorage";
import { CommandThemeTokens, getCategoryColor, getPriorityColor } from "./theme";

interface PlanningSystemProps {
  data: CommandCenterData;
  theme: CommandThemeTokens;
  activeLevel: PlanLevel;
  onChangeLevel: (lvl: PlanLevel) => void;
  onUpdateVision: (vision: string) => void;
  onSaveGoal: (goal: CommandGoal) => void;
  onDeleteGoal: (goalId: string) => void;
  onSaveTask: (task: CommandTask) => void;
  onDeleteTask: (taskId: string) => void;
  onToggleTask: (taskId: string) => void;
}

const LEVEL_META: Record<
  PlanLevel,
  { title: string; subtitle: string; short: string }
> = {
  year: {
    short: "One Year",
    title: "One Year Plan",
    subtitle: "Define your 12-month vision, major milestones, and overarching direction.",
  },
  six_month: {
    short: "Six Month",
    title: "Six Month Plan",
    subtitle: "Half-year execution targets linked directly to your yearly objectives.",
  },
  month: {
    short: "Monthly",
    title: "Monthly Plan",
    subtitle: "Break larger goals into measurable monthly deliverables with clear deadlines.",
  },
  week: {
    short: "Weekly",
    title: "Weekly Plan",
    subtitle: "Prioritized weekly objectives and actionable tasks that drive parent goals forward.",
  },
};

export const PlanningSystem: React.FC<PlanningSystemProps> = ({
  data,
  theme,
  activeLevel,
  onChangeLevel,
  onUpdateVision,
  onSaveGoal,
  onDeleteGoal,
  onSaveTask,
  onDeleteTask,
  onToggleTask,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<"All" | CommandCategory>("All");
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(getMonthKey());
  const [showAllMonths, setShowAllMonths] = useState<boolean>(true);
  const [expandedGoalIds, setExpandedGoalIds] = useState<Record<string, boolean>>({});

  // Vision editing
  const [editingVision, setEditingVision] = useState(false);
  const [visionDraft, setVisionDraft] = useState(data.visionStatement);

  // Goal modal state
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<CommandGoal | null>(null);
  const [gTitle, setGTitle] = useState("");
  const [gDesc, setGDesc] = useState("");
  const [gCategory, setGCategory] = useState<CommandCategory>("Trading");
  const [gPriority, setGPriority] = useState<PriorityLevel>("High");
  const [gTargetDate, setGTargetDate] = useState(getTodayStr());
  const [gParentId, setGParentId] = useState<string>("");
  const [gMilestones, setGMilestones] = useState<GoalMilestone[]>([]);
  const [newMilestoneText, setNewMilestoneText] = useState("");
  const [gManualProgress, setGManualProgress] = useState(0);
  const [gError, setGError] = useState("");

  // Task modal state (Weekly Plan)
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<CommandTask | null>(null);
  const [tTitle, setTTitle] = useState("");
  const [tDesc, setTDesc] = useState("");
  const [tPriority, setTPriority] = useState<PriorityLevel>("High");
  const [tDueDate, setTDueDate] = useState(getTodayStr());
  const [tCategory, setTCategory] = useState<CommandCategory>("Trading");
  const [tParentGoalId, setTParentGoalId] = useState<string>("");
  const [tError, setTError] = useState("");

  // Inline milestone adder per goal card
  const [inlineMilestoneInput, setInlineMilestoneInput] = useState<Record<string, string>>({});

  const goalMap = useMemo(() => new Map(data.goals.map((g) => [g.id, g])), [data.goals]);

  // Parent goal options based on planning level hierarchy
  const parentGoalOptions = useMemo(() => {
    if (activeLevel === "six_month") {
      return data.goals.filter((g) => g.level === "year");
    }
    if (activeLevel === "month") {
      return data.goals.filter((g) => g.level === "six_month" || g.level === "year");
    }
    if (activeLevel === "week") {
      return data.goals.filter((g) => g.level === "month" || g.level === "six_month" || g.level === "year");
    }
    return [];
  }, [activeLevel, data.goals]);

  const filteredGoals = useMemo(() => {
    return data.goals
      .filter((g) => g.level === activeLevel)
      .filter((g) => categoryFilter === "All" || g.category === categoryFilter)
      .filter((g) => {
        if (activeLevel !== "month" || showAllMonths) return true;
        return g.monthKey === selectedMonthKey || g.targetDate.startsWith(selectedMonthKey);
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const pRank = { High: 0, Medium: 1, Low: 2 };
        if (pRank[a.priority] !== pRank[b.priority]) return pRank[a.priority] - pRank[b.priority];
        return (a.targetDate || "9999").localeCompare(b.targetDate || "9999");
      });
  }, [data.goals, activeLevel, categoryFilter, showAllMonths, selectedMonthKey]);

  const filteredTasks = useMemo(() => {
    const pRank = { High: 0, Medium: 1, Low: 2 };
    return data.tasks
      .filter((t) => categoryFilter === "All" || t.category === categoryFilter)
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (pRank[a.priority] !== pRank[b.priority]) return pRank[a.priority] - pRank[b.priority];
        return (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
      });
  }, [data.tasks, categoryFilter]);

  const levelProgress = useMemo(() => {
    if (activeLevel === "month" && !showAllMonths) {
      return computeMonthProgress(selectedMonthKey, data.goals, data.tasks);
    }
    return computeLevelProgress(activeLevel, data.goals, data.tasks);
  }, [activeLevel, showAllMonths, selectedMonthKey, data.goals, data.tasks]);

  const openNewGoalModal = () => {
    setEditingGoal(null);
    setGTitle("");
    setGDesc("");
    setGCategory(categoryFilter === "All" ? "Trading" : categoryFilter);
    setGPriority("High");
    setGTargetDate(getTodayStr());
    setGParentId("");
    setGMilestones([]);
    setNewMilestoneText("");
    setGManualProgress(0);
    setGError("");
    setGoalModalOpen(true);
  };

  const openEditGoalModal = (g: CommandGoal) => {
    setEditingGoal(g);
    setGTitle(g.title);
    setGDesc(g.description);
    setGCategory(g.category);
    setGPriority(g.priority);
    setGTargetDate(g.targetDate);
    setGParentId(g.parentGoalId || "");
    setGMilestones(g.milestones || []);
    setNewMilestoneText("");
    setGManualProgress(g.manualProgress || 0);
    setGError("");
    setGoalModalOpen(true);
  };

  const handleGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gTitle.trim()) {
      setGError("Goal title is required.");
      return;
    }
    const nowIso = new Date().toISOString();
    const target = gTargetDate || getTodayStr();
    const goalObj: CommandGoal = editingGoal
      ? {
          ...editingGoal,
          title: gTitle.trim(),
          description: gDesc.trim(),
          category: gCategory,
          priority: gPriority,
          targetDate: target,
          parentGoalId: gParentId || null,
          milestones: gMilestones,
          manualProgress: gManualProgress,
          monthKey: getMonthKey(target),
          weekStartDate: getWeekBounds(target).start,
          updatedAt: nowIso,
        }
      : {
          id: createUid("goal"),
          level: activeLevel,
          title: gTitle.trim(),
          description: gDesc.trim(),
          category: gCategory,
          targetDate: target,
          priority: gPriority,
          parentGoalId: gParentId || null,
          milestones: gMilestones,
          manualProgress: gManualProgress,
          completed: false,
          monthKey: activeLevel === "month" && !showAllMonths ? selectedMonthKey : getMonthKey(target),
          weekStartDate: getWeekBounds(target).start,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

    onSaveGoal(goalObj);
    setGoalModalOpen(false);
  };

  const openNewTaskModal = () => {
    setEditingTask(null);
    setTTitle("");
    setTDesc("");
    setTPriority("High");
    setTDueDate(getTodayStr());
    setTCategory(categoryFilter === "All" ? "Trading" : categoryFilter);
    setTParentGoalId("");
    setTError("");
    setTaskModalOpen(true);
  };

  const openEditTaskModal = (t: CommandTask) => {
    setEditingTask(t);
    setTTitle(t.title);
    setTDesc(t.description);
    setTPriority(t.priority);
    setTDueDate(t.dueDate);
    setTCategory(t.category);
    setTParentGoalId(t.parentGoalId || "");
    setTError("");
    setTaskModalOpen(true);
  };

  const handleTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tTitle.trim()) {
      setTError("Task title is required.");
      return;
    }
    const nowIso = new Date().toISOString();
    const due = tDueDate || getTodayStr();
    const taskObj: CommandTask = editingTask
      ? {
          ...editingTask,
          title: tTitle.trim(),
          description: tDesc.trim(),
          priority: tPriority,
          dueDate: due,
          category: tCategory,
          parentGoalId: tParentGoalId || null,
          weekStartDate: getWeekBounds(due).start,
          updatedAt: nowIso,
        }
      : {
          id: createUid("task"),
          title: tTitle.trim(),
          description: tDesc.trim(),
          priority: tPriority,
          dueDate: due,
          completed: false,
          parentGoalId: tParentGoalId || null,
          category: tCategory,
          weekStartDate: getWeekBounds(due).start,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
    onSaveTask(taskObj);
    setTaskModalOpen(false);
  };

  const toggleMilestoneOnGoal = (goal: CommandGoal, milestoneId: string) => {
    const updatedMilestones = (goal.milestones || []).map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m
    );
    onSaveGoal({
      ...goal,
      milestones: updatedMilestones,
      updatedAt: new Date().toISOString(),
    });
  };

  const addInlineMilestone = (goal: CommandGoal) => {
    const text = (inlineMilestoneInput[goal.id] || "").trim();
    if (!text) return;
    const newM: GoalMilestone = { id: createUid("ms"), title: text, completed: false };
    onSaveGoal({
      ...goal,
      milestones: [...(goal.milestones || []), newM],
      updatedAt: new Date().toISOString(),
    });
    setInlineMilestoneInput((prev) => ({ ...prev, [goal.id]: "" }));
  };

  const deleteInlineMilestone = (goal: CommandGoal, milestoneId: string) => {
    onSaveGoal({
      ...goal,
      milestones: (goal.milestones || []).filter((m) => m.id !== milestoneId),
      updatedAt: new Date().toISOString(),
    });
  };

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

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Level Segmented Tabs + Progress Summary */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "14px",
        }}
      >
        <div
          style={{
            display: "flex",
            gap: "4px",
            padding: "4px",
            borderRadius: "11px",
            background: theme.surface,
            border: `1px solid ${theme.border}`,
            flexWrap: "wrap",
          }}
        >
          {(["year", "six_month", "month", "week"] as PlanLevel[]).map((lvl) => {
            const active = activeLevel === lvl;
            const count =
              lvl === "week"
                ? data.goals.filter((g) => g.level === "week").length + data.tasks.length
                : data.goals.filter((g) => g.level === lvl).length;

            return (
              <button
                key={lvl}
                type="button"
                onClick={() => onChangeLevel(lvl)}
                className="tj-focus-visible"
                style={{
                  padding: "8px 14px",
                  borderRadius: "8px",
                  border: "none",
                  background: active ? theme.accent : "transparent",
                  color: active ? "#ffffff" : theme.textSecondary,
                  fontSize: "13px",
                  fontWeight: active ? 600 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span>{LEVEL_META[lvl].short}</span>
                <span
                  className="tj-mono"
                  style={{
                    fontSize: "11.5px",
                    opacity: active ? 0.9 : 0.65,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          {activeLevel === "week" && (
            <button
              type="button"
              onClick={openNewTaskModal}
              className="tj-focus-visible"
              style={{
                padding: "9px 15px",
                borderRadius: "9px",
                background: theme.accent,
                color: "#fff",
                border: "none",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                whiteSpace: "nowrap",
              }}
            >
              <Plus size={15} /> Add Task
            </button>
          )}
          <button
            type="button"
            onClick={openNewGoalModal}
            className="tj-focus-visible"
            style={{
              padding: "9px 15px",
              borderRadius: "9px",
              background: activeLevel === "week" ? theme.surface : theme.accent,
              color: activeLevel === "week" ? theme.text : "#fff",
              border: activeLevel === "week" ? `1px solid ${theme.borderStrong}` : "none",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              whiteSpace: "nowrap",
            }}
          >
            <Plus size={15} /> New {LEVEL_META[activeLevel].short} Goal
          </button>
        </div>
      </div>

      {/* Header Card with Overall Level Progress */}
      <div
        style={{
          background: theme.surface,
          border: `1px solid ${theme.border}`,
          borderRadius: "14px",
          padding: "20px",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "16px",
          }}
        >
          <div>
            <h2 className="tj-display" style={{ margin: 0, fontSize: "20px", fontWeight: 700, color: theme.text }}>
              {LEVEL_META[activeLevel].title}
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: "13.5px", color: theme.muted }}>
              {LEVEL_META[activeLevel].subtitle}
            </p>
          </div>

          <div style={{ textAlign: "right", minWidth: "150px" }}>
            <div style={{ fontSize: "12px", color: theme.muted }}>Overall Progress</div>
            <div
              className="tj-mono"
              style={{
                fontSize: "24px",
                fontWeight: 700,
                color: theme.text,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {levelProgress.pct}%
            </div>
          </div>
        </div>

        <div
          style={{
            height: "7px",
            borderRadius: "4px",
            background: theme.surfaceSubtle,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${levelProgress.pct}%`,
              height: "100%",
              background: levelProgress.pct === 100 ? theme.success : theme.accent,
              borderRadius: "4px",
              transition: "width 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          />
        </div>

        {/* One-Year Vision Statement Editor */}
        {activeLevel === "year" && (
          <div
            style={{
              borderTop: `1px solid ${theme.border}`,
              paddingTop: "14px",
              marginTop: "2px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
              <span style={{ fontSize: "12.5px", fontWeight: 600, color: theme.textSecondary }}>
                12-Month Vision Statement
              </span>
              {!editingVision && (
                <button
                  type="button"
                  onClick={() => {
                    setVisionDraft(data.visionStatement);
                    setEditingVision(true);
                  }}
                  className="tj-focus-visible"
                  style={{
                    background: "transparent",
                    border: "none",
                    color: theme.accentText,
                    fontSize: "12px",
                    fontWeight: 500,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  <Pencil size={12} /> {data.visionStatement ? "Edit vision" : "Write vision"}
                </button>
              )}
            </div>

            {editingVision ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <textarea
                  rows={3}
                  style={inputStyle}
                  placeholder="Describe who you want to become, what targets you will achieve, and what standard you will hold over the next 12 months..."
                  value={visionDraft}
                  onChange={(e) => setVisionDraft(e.target.value)}
                  autoFocus
                />
                <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    onClick={() => setEditingVision(false)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "7px",
                      background: "transparent",
                      border: `1px solid ${theme.borderStrong}`,
                      color: theme.textSecondary,
                      fontSize: "12.5px",
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateVision(visionDraft.trim());
                      setEditingVision(false);
                    }}
                    style={{
                      padding: "6px 14px",
                      borderRadius: "7px",
                      background: theme.accent,
                      border: "none",
                      color: "#fff",
                      fontSize: "12.5px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Save Vision
                  </button>
                </div>
              </div>
            ) : (
              <p
                style={{
                  margin: 0,
                  fontSize: "14px",
                  lineHeight: 1.6,
                  color: data.visionStatement ? theme.text : theme.muted,
                }}
              >
                {data.visionStatement || "No vision statement set yet. Click 'Write vision' to define your compass for the year."}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Category & Month Filters */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
          {(["All", ...COMMAND_CATEGORIES] as Array<"All" | CommandCategory>).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className="tj-focus-visible"
                style={{
                  padding: "6px 12px",
                  borderRadius: "8px",
                  border: `1px solid ${active ? theme.accent : theme.border}`,
                  background: active ? theme.accentSoft : theme.surface,
                  color: active ? theme.accentText : theme.textSecondary,
                  fontSize: "12.5px",
                  fontWeight: active ? 600 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {activeLevel === "month" && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <label style={{ fontSize: "12.5px", color: theme.muted, display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={showAllMonths}
                onChange={(e) => setShowAllMonths(e.target.checked)}
              />
              Show all months
            </label>
            {!showAllMonths && (
              <input
                type="month"
                value={selectedMonthKey}
                onChange={(e) => setSelectedMonthKey(e.target.value)}
                style={{
                  padding: "6px 10px",
                  borderRadius: "8px",
                  border: `1px solid ${theme.borderStrong}`,
                  background: theme.surface,
                  color: theme.text,
                  fontSize: "12.5px",
                }}
              />
            )}
          </div>
        )}
      </div>

      {/* WEEKLY TASKS SECTION (when on Weekly Plan) */}
      {activeLevel === "week" && (
        <section
          style={{
            background: theme.surface,
            border: `1px solid ${theme.border}`,
            borderRadius: "14px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h3 className="tj-display" style={{ margin: 0, fontSize: "16px", fontWeight: 600, color: theme.text }}>
                Weekly Action Tasks
              </h3>
              <p style={{ margin: "2px 0 0", fontSize: "12.5px", color: theme.muted }}>
                Completing tasks linked to a Monthly, 6-Month, or Yearly goal automatically updates parent progress.
              </p>
            </div>
            <span
              className="tj-mono"
              style={{ fontSize: "12.5px", color: theme.muted, fontVariantNumeric: "tabular-nums" }}
            >
              {filteredTasks.filter((t) => t.completed).length}/{filteredTasks.length} completed
            </span>
          </div>

          {filteredTasks.length === 0 ? (
            <div
              style={{
                padding: "28px 16px",
                textAlign: "center",
                color: theme.muted,
                borderTop: `1px solid ${theme.border}`,
              }}
            >
              <p style={{ margin: "0 0 12px", fontSize: "13.5px" }}>
                No weekly tasks added yet. Add concrete tasks with priorities and deadlines.
              </p>
              <button
                type="button"
                onClick={openNewTaskModal}
                style={{
                  padding: "8px 16px",
                  borderRadius: "8px",
                  background: theme.accent,
                  color: "#fff",
                  border: "none",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Add First Weekly Task
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              {filteredTasks.map((t) => {
                const parentGoal = t.parentGoalId ? goalMap.get(t.parentGoalId) : null;
                const catColor = getCategoryColor(t.category, theme.mode);
                return (
                  <div
                    key={t.id}
                    style={{
                      padding: "12px 4px",
                      borderTop: `1px solid ${theme.border}`,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: "12px",
                      opacity: t.completed ? 0.68 : 1,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "flex-start", gap: "12px", minWidth: 0, flex: 1 }}>
                      <button
                        type="button"
                        onClick={() => onToggleTask(t.id)}
                        className="tj-focus-visible"
                        aria-label={t.completed ? "Mark task incomplete" : "Mark task complete"}
                        style={{
                          background: "transparent",
                          border: "none",
                          padding: "2px",
                          marginTop: "1px",
                          cursor: "pointer",
                          color: t.completed ? theme.success : theme.muted,
                          flexShrink: 0,
                        }}
                      >
                        {t.completed ? <CheckCircle2 size={19} /> : <Circle size={19} />}
                      </button>

                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: "14px",
                            fontWeight: 600,
                            color: theme.text,
                            textDecoration: t.completed ? "line-through" : "none",
                          }}
                        >
                          {t.title}
                        </div>
                        {t.description && (
                          <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: theme.textSecondary, lineHeight: 1.45 }}>
                            {t.description}
                          </p>
                        )}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            flexWrap: "wrap",
                            marginTop: "6px",
                            fontSize: "12px",
                            color: theme.muted,
                          }}
                        >
                          <span style={{ color: getPriorityColor(t.priority, theme.mode), fontWeight: 600 }}>
                            {t.priority} priority
                          </span>
                          <span aria-hidden="true">·</span>
                          <span style={{ color: catColor.text }}>{t.category}</span>
                          {t.dueDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tj-mono" style={{ fontVariantNumeric: "tabular-nums" }}>
                                Due {formatShortDate(t.dueDate)}
                              </span>
                            </>
                          )}
                          {parentGoal && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", color: theme.accentText }}>
                                <Link2 size={12} /> {parentGoal.title}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "4px", flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => openEditTaskModal(t)}
                        title="Edit task"
                        className="tj-focus-visible"
                        style={{
                          background: "transparent",
                          border: "none",
                          color: theme.muted,
                          cursor: "pointer",
                          padding: "6px",
                          borderRadius: "6px",
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(t.id)}
                        title="Delete task"
                        className="tj-focus-visible"
                        style={{
                          background: "transparent",
                          border: "none",
                          color: theme.muted,
                          cursor: "pointer",
                          padding: "6px",
                          borderRadius: "6px",
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* GOALS LIST FOR ACTIVE LEVEL */}
      <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        {activeLevel === "week" && (
          <h3 className="tj-display" style={{ margin: "4px 0 0", fontSize: "15.5px", fontWeight: 600, color: theme.text }}>
            Weekly Objectives ({filteredGoals.length})
          </h3>
        )}

        {filteredGoals.length === 0 ? (
          <div
            style={{
              background: theme.surface,
              border: `1px solid ${theme.border}`,
              borderRadius: "14px",
              padding: "36px 20px",
              textAlign: "center",
              color: theme.muted,
            }}
          >
            <p style={{ margin: "0 0 14px", fontSize: "14px" }}>
              No {LEVEL_META[activeLevel].short.toLowerCase()} goals{" "}
              {categoryFilter !== "All" ? `in ${categoryFilter}` : "added yet"}.
            </p>
            <button
              type="button"
              onClick={openNewGoalModal}
              className="tj-focus-visible"
              style={{
                padding: "9px 18px",
                borderRadius: "9px",
                background: theme.accent,
                color: "#fff",
                border: "none",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Create {LEVEL_META[activeLevel].short} Goal
            </button>
          </div>
        ) : (
          filteredGoals.map((goal) => {
            const prog = computeGoalProgress(goal, data.goals, data.tasks);
            const parentGoal = goal.parentGoalId ? goalMap.get(goal.parentGoalId) : null;
            const childGoals = data.goals.filter((g) => g.parentGoalId === goal.id);
            const childTasks = data.tasks.filter((t) => t.parentGoalId === goal.id);
            const catColor = getCategoryColor(goal.category, theme.mode);
            const isExpanded = expandedGoalIds[goal.id] !== false; // default expanded for ease of milestone use
            const hasChildren = childGoals.length > 0 || childTasks.length > 0 || (goal.milestones || []).length > 0;

            return (
              <div
                key={goal.id}
                style={{
                  background: theme.surface,
                  border: `1px solid ${theme.border}`,
                  borderRadius: "14px",
                  padding: "18px 20px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                {/* Top row: Completion Toggle + Title + Progress + Actions */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "14px" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "12px", flex: 1, minWidth: 0 }}>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveGoal({
                          ...goal,
                          completed: !goal.completed,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      title={goal.completed ? "Reopen goal" : "Mark goal completed"}
                      className="tj-focus-visible"
                      style={{
                        width: "22px",
                        height: "22px",
                        borderRadius: "6px",
                        border: `1.5px solid ${goal.completed || prog.pct === 100 ? theme.success : theme.borderStrong}`,
                        background: goal.completed ? theme.success : "transparent",
                        color: "#fff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        marginTop: "2px",
                        flexShrink: 0,
                      }}
                    >
                      {goal.completed && <Check size={14} strokeWidth={3} />}
                    </button>

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: "16px",
                          fontWeight: 600,
                          color: theme.text,
                          textDecoration: goal.completed ? "line-through" : "none",
                          opacity: goal.completed ? 0.72 : 1,
                        }}
                      >
                        {goal.title}
                      </div>

                      {goal.description && (
                        <p
                          style={{
                            margin: "4px 0 0",
                            fontSize: "13.5px",
                            color: theme.textSecondary,
                            lineHeight: 1.5,
                          }}
                        >
                          {goal.description}
                        </p>
                      )}

                      {/* Unboxed clean metadata line */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          flexWrap: "wrap",
                          marginTop: "8px",
                          fontSize: "12px",
                          color: theme.muted,
                        }}
                      >
                        <span style={{ color: catColor.text, fontWeight: 600 }}>{goal.category}</span>
                        <span aria-hidden="true">·</span>
                        <span style={{ color: getPriorityColor(goal.priority, theme.mode), fontWeight: 500 }}>
                          {goal.priority} priority
                        </span>
                        {goal.targetDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tj-mono" style={{ fontVariantNumeric: "tabular-nums" }}>
                              Target {formatShortDate(goal.targetDate)}
                            </span>
                          </>
                        )}
                        {parentGoal && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                color: theme.accentText,
                              }}
                            >
                              <Link2 size={12} /> Supports: {parentGoal.title}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                    <span
                      className="tj-mono"
                      style={{
                        fontSize: "15px",
                        fontWeight: 700,
                        color: prog.pct === 100 ? theme.success : theme.text,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {prog.pct}%
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditGoalModal(goal)}
                      title="Edit goal"
                      className="tj-focus-visible"
                      style={{
                        background: "transparent",
                        border: "none",
                        color: theme.muted,
                        cursor: "pointer",
                        padding: "6px",
                        borderRadius: "6px",
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal.id)}
                      title="Delete goal"
                      className="tj-focus-visible"
                      style={{
                        background: "transparent",
                        border: "none",
                        color: theme.muted,
                        cursor: "pointer",
                        padding: "6px",
                        borderRadius: "6px",
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Progress Bar + Source Explanation */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <div
                    style={{
                      height: "6px",
                      borderRadius: "3px",
                      background: theme.surfaceSubtle,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${prog.pct}%`,
                        height: "100%",
                        background: prog.pct === 100 ? theme.success : catColor.dot,
                        borderRadius: "3px",
                        transition: "width 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
                      }}
                    />
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "11.5px",
                      color: theme.muted,
                      flexWrap: "wrap",
                      gap: "8px",
                    }}
                  >
                    <span>
                      Progress basis: {prog.sourceLabel}
                    </span>

                    {/* Manual slider only when no milestones and no linked child goals/tasks */}
                    {!hasChildren && !goal.completed && (
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span>Adjust:</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={goal.manualProgress || 0}
                          onChange={(e) =>
                            onSaveGoal({
                              ...goal,
                              manualProgress: Number(e.target.value),
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          style={{ width: "110px", accentColor: theme.accent, cursor: "pointer" }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Expandable Milestones & Linked Children */}
                <div style={{ borderTop: `1px solid ${theme.border}`, paddingTop: "10px" }}>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGoalIds((prev) => ({ ...prev, [goal.id]: !isExpanded }))
                    }
                    className="tj-focus-visible"
                    style={{
                      background: "transparent",
                      border: "none",
                      color: theme.textSecondary,
                      fontSize: "12.5px",
                      fontWeight: 600,
                      cursor: "pointer",
                      padding: 0,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    <span>
                      Milestones ({prog.milestonesCompleted}/{prog.milestonesTotal})
                      {childGoals.length > 0 && ` · ${childGoals.length} linked child goals`}
                      {childTasks.length > 0 && ` · ${childTasks.length} linked tasks`}
                    </span>
                  </button>

                  {isExpanded && (
                    <div style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "8px" }}>
                      {(goal.milestones || []).map((m) => (
                        <div
                          key={m.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "8px",
                            padding: "6px 8px",
                            borderRadius: "8px",
                            background: theme.surfaceSubtle,
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => toggleMilestoneOnGoal(goal, m.id)}
                            style={{
                              background: "transparent",
                              border: "none",
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                              cursor: "pointer",
                              color: m.completed ? theme.muted : theme.text,
                              fontSize: "13px",
                              textDecoration: m.completed ? "line-through" : "none",
                              padding: 0,
                              textAlign: "left",
                            }}
                          >
                            {m.completed ? (
                              <CheckCircle2 size={15} color={theme.success} />
                            ) : (
                              <Circle size={15} color={theme.muted} />
                            )}
                            <span>{m.title}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteInlineMilestone(goal, m.id)}
                            title="Remove milestone"
                            style={{
                              background: "transparent",
                              border: "none",
                              color: theme.muted,
                              cursor: "pointer",
                              padding: "2px 4px",
                            }}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))}

                      {/* Inline Quick Add Milestone */}
                      <div style={{ display: "flex", gap: "8px", marginTop: "2px" }}>
                        <input
                          type="text"
                          placeholder="Add a milestone..."
                          value={inlineMilestoneInput[goal.id] || ""}
                          onChange={(e) =>
                            setInlineMilestoneInput((prev) => ({
                              ...prev,
                              [goal.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addInlineMilestone(goal);
                            }
                          }}
                          style={{
                            ...inputStyle,
                            padding: "7px 10px",
                            fontSize: "12.5px",
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => addInlineMilestone(goal)}
                          style={{
                            padding: "7px 12px",
                            borderRadius: "8px",
                            background: theme.surfaceSubtle,
                            border: `1px solid ${theme.borderStrong}`,
                            color: theme.text,
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                          }}
                        >
                          Add
                        </button>
                      </div>

                      {/* Display Linked Child Goals & Tasks summary */}
                      {(childGoals.length > 0 || childTasks.length > 0) && (
                        <div
                          style={{
                            marginTop: "4px",
                            paddingTop: "8px",
                            borderTop: `1px dashed ${theme.border}`,
                            display: "flex",
                            flexDirection: "column",
                            gap: "4px",
                            fontSize: "12px",
                            color: theme.muted,
                          }}
                        >
                          {childGoals.map((cg) => {
                            const cgProg = computeGoalProgress(cg, data.goals, data.tasks);
                            return (
                              <div
                                key={cg.id}
                                style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
                              >
                                <span>
                                  ↳ {cg.title} ({LEVEL_META[cg.level].short})
                                </span>
                                <span className="tj-mono" style={{ fontVariantNumeric: "tabular-nums" }}>
                                  {cgProg.pct}%
                                </span>
                              </div>
                            );
                          })}
                          {childTasks.map((ct) => (
                            <div
                              key={ct.id}
                              style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
                            >
                              <span style={{ textDecoration: ct.completed ? "line-through" : "none" }}>
                                ↳ Task: {ct.title}
                              </span>
                              <span style={{ color: ct.completed ? theme.success : theme.muted }}>
                                {ct.completed ? "Done" : "Pending"}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* GOAL ADD / EDIT MODAL */}
      {goalModalOpen && (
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
          onClick={() => setGoalModalOpen(false)}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "540px",
              maxHeight: "90vh",
              overflowY: "auto",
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
                {editingGoal ? "Edit Goal" : `New ${LEVEL_META[activeLevel].short} Goal`}
              </h3>
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
                style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleGoalSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={labelStyle}>Goal Title</label>
                <input
                  type="text"
                  style={inputStyle}
                  placeholder="e.g. Build consistent 3R/month trading process"
                  value={gTitle}
                  onChange={(e) => setGTitle(e.target.value)}
                  autoFocus
                />
              </div>

              <div>
                <label style={labelStyle}>Description</label>
                <textarea
                  rows={3}
                  style={{ ...inputStyle, resize: "vertical" }}
                  placeholder="What does success look like? Key criteria and measurable outcomes..."
                  value={gDesc}
                  onChange={(e) => setGDesc(e.target.value)}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={labelStyle}>Category</label>
                  <select
                    style={inputStyle}
                    value={gCategory}
                    onChange={(e) => setGCategory(e.target.value as CommandCategory)}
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
                    value={gPriority}
                    onChange={(e) => setGPriority(e.target.value as PriorityLevel)}
                  >
                    {PRIORITY_LEVELS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Target Date</label>
                  <input
                    type="date"
                    style={inputStyle}
                    value={gTargetDate}
                    onChange={(e) => setGTargetDate(e.target.value)}
                  />
                </div>
              </div>

              {parentGoalOptions.length > 0 && (
                <div>
                  <label style={labelStyle}>Connect to Parent Goal</label>
                  <select
                    style={inputStyle}
                    value={gParentId}
                    onChange={(e) => setGParentId(e.target.value)}
                  >
                    <option value="">None (Standalone)</option>
                    {parentGoalOptions
                      .filter((p) => p.id !== editingGoal?.id)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} ({LEVEL_META[p.level].short})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label style={labelStyle}>Milestones</label>
                <div style={{ display: "flex", gap: "8px", marginBottom: "8px" }}>
                  <input
                    type="text"
                    style={inputStyle}
                    placeholder="Add milestone step..."
                    value={newMilestoneText}
                    onChange={(e) => setNewMilestoneText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (newMilestoneText.trim()) {
                          setGMilestones((prev) => [
                            ...prev,
                            { id: createUid("ms"), title: newMilestoneText.trim(), completed: false },
                          ]);
                          setNewMilestoneText("");
                        }
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newMilestoneText.trim()) return;
                      setGMilestones((prev) => [
                        ...prev,
                        { id: createUid("ms"), title: newMilestoneText.trim(), completed: false },
                      ]);
                      setNewMilestoneText("");
                    }}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "8px",
                      background: theme.surfaceSubtle,
                      border: `1px solid ${theme.borderStrong}`,
                      color: theme.text,
                      fontSize: "12.5px",
                      fontWeight: 600,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Add
                  </button>
                </div>

                {gMilestones.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {gMilestones.map((m) => (
                      <div
                        key={m.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "6px 10px",
                          borderRadius: "8px",
                          background: theme.surfaceSubtle,
                          fontSize: "13px",
                        }}
                      >
                        <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                          <input
                            type="checkbox"
                            checked={m.completed}
                            onChange={() =>
                              setGMilestones((prev) =>
                                prev.map((x) => (x.id === m.id ? { ...x, completed: !x.completed } : x))
                              )
                            }
                          />
                          <span>{m.title}</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setGMilestones((prev) => prev.filter((x) => x.id !== m.id))}
                          style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer" }}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {gMilestones.length === 0 && (
                <div>
                  <label style={labelStyle}>Manual Progress ({gManualProgress}%)</label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={gManualProgress}
                    onChange={(e) => setGManualProgress(Number(e.target.value))}
                    style={{ width: "100%", accentColor: theme.accent }}
                  />
                </div>
              )}

              {gError && <div style={{ fontSize: "12.5px", color: theme.danger }}>{gError}</div>}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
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
                  {editingGoal ? "Save Changes" : "Create Goal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TASK ADD / EDIT MODAL */}
      {taskModalOpen && (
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
          onClick={() => setTaskModalOpen(false)}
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
                {editingTask ? "Edit Weekly Task" : "New Weekly Task"}
              </h3>
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleTaskSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={labelStyle}>Task Title</label>
                <input
                  type="text"
                  style={inputStyle}
                  placeholder="e.g. Complete 10 backtest screenshots for London killzone"
                  value={tTitle}
                  onChange={(e) => setTTitle(e.target.value)}
                  autoFocus
                />
              </div>

              <div>
                <label style={labelStyle}>Description</label>
                <textarea
                  rows={2}
                  style={{ ...inputStyle, resize: "vertical" }}
                  placeholder="Details or checklist notes..."
                  value={tDesc}
                  onChange={(e) => setTDesc(e.target.value)}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={labelStyle}>Priority</label>
                  <select
                    style={inputStyle}
                    value={tPriority}
                    onChange={(e) => setTPriority(e.target.value as PriorityLevel)}
                  >
                    {PRIORITY_LEVELS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Category</label>
                  <select
                    style={inputStyle}
                    value={tCategory}
                    onChange={(e) => setTCategory(e.target.value as CommandCategory)}
                  >
                    {COMMAND_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Deadline</label>
                  <input
                    type="date"
                    style={inputStyle}
                    value={tDueDate}
                    onChange={(e) => setTDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label style={labelStyle}>Connect to Goal</label>
                <select
                  style={inputStyle}
                  value={tParentGoalId}
                  onChange={(e) => setTParentGoalId(e.target.value)}
                >
                  <option value="">None (Standalone task)</option>
                  {data.goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} ({LEVEL_META[g.level].short})
                    </option>
                  ))}
                </select>
              </div>

              {tError && <div style={{ fontSize: "12.5px", color: theme.danger }}>{tError}</div>}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
                <button
                  type="button"
                  onClick={() => setTaskModalOpen(false)}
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
                  {editingTask ? "Save Task" : "Add Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
