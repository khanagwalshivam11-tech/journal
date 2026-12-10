import React, { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Link2,
  Pencil,
  Plus,
  Trash2,
  X,
  Calendar as CalendarIcon,
  FileText,
  Flag,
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

const PLAN_TABS: Array<{ id: PlanLevel; label: string; heading: string; subtitle: string }> = [
  {
    id: "year",
    label: "1 Year Plan",
    heading: "1 Year Plan",
    subtitle: "Your 12-month direction, core objectives, and long-horizon milestones.",
  },
  {
    id: "six_month",
    label: "6 Months Plan",
    heading: "6 Months Plan",
    subtitle: "Half-year execution goals connected to your yearly direction.",
  },
  {
    id: "month",
    label: "Monthly Plan",
    heading: "Monthly Plan",
    subtitle: "Measurable monthly deliverables broken down from broader objectives.",
  },
  {
    id: "week",
    label: "Weekly Plan",
    heading: "Weekly Plan",
    subtitle: "Focused weekly objectives and prioritized tasks driving real momentum.",
  },
];

// Minimal circular progress SVG ring
const CircularProgress: React.FC<{
  pct: number;
  size?: number;
  strokeWidth?: number;
  trackColor: string;
  fillColor: string;
}> = ({ pct, size = 22, strokeWidth = 2.5, trackColor, fillColor }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={trackColor}
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={fillColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dashoffset 0.3s cubic-bezier(0.16, 1, 0.3, 1)" }}
      />
    </svg>
  );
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
  const isLight = theme.mode === "light";

  // Dedicated Apple-inspired palette refinements for the Planning Notebook
  const blueAccent = isLight ? "#0071e3" : "#0a84ff";
  const blueSoft = isLight ? "rgba(0, 113, 227, 0.08)" : "rgba(10, 132, 255, 0.14)";
  const notebookSurface = isLight ? "#ffffff" : "#131418";
  const notebookSubtle = isLight ? "#f5f5f7" : "#1a1b20";
  const hairline = isLight ? "rgba(15, 23, 42, 0.08)" : "rgba(255, 255, 255, 0.08)";
  const hairlineStrong = isLight ? "rgba(15, 23, 42, 0.15)" : "rgba(255, 255, 255, 0.16)";
  const successColor = isLight ? "#16a34a" : "#30d158";

  // Filter & UI state
  const [categoryFilter, setCategoryFilter] = useState<"All" | CommandCategory>("All");
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(getMonthKey());
  const [showAllMonths, setShowAllMonths] = useState<boolean>(true);
  const [expandedGoalIds, setExpandedGoalIds] = useState<Record<string, boolean>>({});
  const [showCompletedSection, setShowCompletedSection] = useState<boolean>(false);
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);

  // Vision editing
  const [editingVision, setEditingVision] = useState(false);
  const [visionDraft, setVisionDraft] = useState(data.visionStatement);

  useEffect(() => {
    setVisionDraft(data.visionStatement);
  }, [data.visionStatement]);

  // Inline note drafts & inline quick-adders inside expanded goals
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savedNoteIndicator, setSavedNoteIndicator] = useState<string | null>(null);
  const [inlineMilestoneInput, setInlineMilestoneInput] = useState<Record<string, string>>({});
  const [inlineSubtaskInput, setInlineSubtaskInput] = useState<Record<string, string>>({});

  // Goal Modal State
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<CommandGoal | null>(null);
  const [gTitle, setGTitle] = useState("");
  const [gDesc, setGDesc] = useState("");
  const [gNotes, setGNotes] = useState("");
  const [gCategory, setGCategory] = useState<CommandCategory>("Trading");
  const [gPriority, setGPriority] = useState<PriorityLevel>("High");
  const [gTargetDate, setGTargetDate] = useState(getTodayStr());
  const [gParentId, setGParentId] = useState<string>("");
  const [gMilestones, setGMilestones] = useState<GoalMilestone[]>([]);
  const [newMilestoneText, setNewMilestoneText] = useState("");
  const [gManualProgress, setGManualProgress] = useState(0);
  const [gError, setGError] = useState("");

  // Task Modal State
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<CommandTask | null>(null);
  const [tTitle, setTTitle] = useState("");
  const [tDesc, setTDesc] = useState("");
  const [tPriority, setTPriority] = useState<PriorityLevel>("High");
  const [tDueDate, setTDueDate] = useState(getTodayStr());
  const [tCategory, setTCategory] = useState<CommandCategory>("Trading");
  const [tParentGoalId, setTParentGoalId] = useState<string>("");
  const [tError, setTError] = useState("");

  const activeMeta = PLAN_TABS.find((t) => t.id === activeLevel) || PLAN_TABS[0];
  const goalMap = useMemo(() => new Map(data.goals.map((g) => [g.id, g])), [data.goals]);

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
    const pRank = { High: 0, Medium: 1, Low: 2 };
    return data.goals
      .filter((g) => g.level === activeLevel)
      .filter((g) => categoryFilter === "All" || g.category === categoryFilter)
      .filter((g) => {
        if (activeLevel !== "month" || showAllMonths) return true;
        return g.monthKey === selectedMonthKey || g.targetDate.startsWith(selectedMonthKey);
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (pRank[a.priority] !== pRank[b.priority]) return pRank[a.priority] - pRank[b.priority];
        return (a.targetDate || "9999").localeCompare(b.targetDate || "9999");
      });
  }, [data.goals, activeLevel, categoryFilter, showAllMonths, selectedMonthKey]);

  const activeGoals = useMemo(() => filteredGoals.filter((g) => !g.completed), [filteredGoals]);
  const completedGoals = useMemo(() => filteredGoals.filter((g) => g.completed), [filteredGoals]);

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

  const activeTasks = useMemo(() => filteredTasks.filter((t) => !t.completed), [filteredTasks]);
  const completedTasks = useMemo(() => filteredTasks.filter((t) => t.completed), [filteredTasks]);

  const levelProgress = useMemo(() => {
    if (activeLevel === "month" && !showAllMonths) {
      return computeMonthProgress(selectedMonthKey, data.goals, data.tasks);
    }
    return computeLevelProgress(activeLevel, data.goals, data.tasks);
  }, [activeLevel, showAllMonths, selectedMonthKey, data.goals, data.tasks]);

  // Counts for completed vs pending in current view
  const viewCounts = useMemo(() => {
    if (activeLevel === "week") {
      const total = filteredGoals.length + filteredTasks.length;
      const done = completedGoals.length + completedTasks.length;
      return { total, completed: done, pending: total - done };
    }
    return {
      total: filteredGoals.length,
      completed: completedGoals.length,
      pending: activeGoals.length,
    };
  }, [activeLevel, filteredGoals.length, filteredTasks.length, completedGoals.length, completedTasks.length, activeGoals.length]);

  const toggleExpandGoal = (goal: CommandGoal) => {
    setExpandedGoalIds((prev) => {
      const nextOpen = !prev[goal.id];
      if (nextOpen && noteDrafts[goal.id] === undefined) {
        setNoteDrafts((d) => ({ ...d, [goal.id]: goal.notes || "" }));
      }
      return { ...prev, [goal.id]: nextOpen };
    });
  };

  // Goal Modal Openers
  const openNewGoalModal = () => {
    setEditingGoal(null);
    setGTitle("");
    setGDesc("");
    setGNotes("");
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
    setGNotes(g.notes || "");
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
      setGError("Please enter a goal title.");
      return;
    }
    const nowIso = new Date().toISOString();
    const target = gTargetDate || getTodayStr();
    const goalObj: CommandGoal = editingGoal
      ? {
          ...editingGoal,
          title: gTitle.trim(),
          description: gDesc.trim(),
          notes: gNotes.trim() || undefined,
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
          notes: gNotes.trim() || undefined,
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
    if (editingGoal) {
      setNoteDrafts((d) => ({ ...d, [editingGoal.id]: gNotes.trim() }));
    }
    setGoalModalOpen(false);
  };

  // Task Modal Openers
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
      setTError("Please enter a task title.");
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

  // Expanded Item Actions
  const toggleMilestoneOnGoal = (goal: CommandGoal, milestoneId: string) => {
    onSaveGoal({
      ...goal,
      milestones: (goal.milestones || []).map((m) =>
        m.id === milestoneId ? { ...m, completed: !m.completed } : m
      ),
      updatedAt: new Date().toISOString(),
    });
  };

  const addInlineMilestone = (goal: CommandGoal) => {
    const text = (inlineMilestoneInput[goal.id] || "").trim();
    if (!text) return;
    onSaveGoal({
      ...goal,
      milestones: [...(goal.milestones || []), { id: createUid("ms"), title: text, completed: false }],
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

  const addInlineSubtask = (goal: CommandGoal) => {
    const text = (inlineSubtaskInput[goal.id] || "").trim();
    if (!text) return;
    const nowIso = new Date().toISOString();
    const due = goal.targetDate || getTodayStr();
    onSaveTask({
      id: createUid("task"),
      title: text,
      description: "",
      priority: goal.priority,
      dueDate: due,
      completed: false,
      parentGoalId: goal.id,
      category: goal.category,
      weekStartDate: getWeekBounds(due).start,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    setInlineSubtaskInput((prev) => ({ ...prev, [goal.id]: "" }));
  };

  const saveGoalNotes = (goal: CommandGoal, nextNotes: string) => {
    if ((goal.notes || "") === nextNotes) return;
    onSaveGoal({
      ...goal,
      notes: nextNotes,
      updatedAt: new Date().toISOString(),
    });
    setSavedNoteIndicator(goal.id);
    setTimeout(() => setSavedNoteIndicator((cur) => (cur === goal.id ? null : cur)), 1600);
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: "10px",
    border: `1px solid ${hairlineStrong}`,
    background: notebookSubtle,
    color: theme.text,
    fontSize: "13.5px",
    outline: "none",
    fontFamily: "inherit",
    boxSizing: "border-box",
    transition: "border-color 0.15s ease",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: "12px",
    fontWeight: 500,
    color: theme.muted,
    marginBottom: "6px",
  };

  // Render a single Apple Reminders / Linear-inspired Goal Row
  const renderGoalRow = (goal: CommandGoal, isFirst: boolean) => {
    const prog = computeGoalProgress(goal, data.goals, data.tasks);
    const parentGoal = goal.parentGoalId ? goalMap.get(goal.parentGoalId) : null;
    const childGoals = data.goals.filter((g) => g.parentGoalId === goal.id);
    const childTasks = data.tasks.filter((t) => t.parentGoalId === goal.id);
    const milestones = goal.milestones || [];
    const catColor = getCategoryColor(goal.category, theme.mode);
    const isExpanded = !!expandedGoalIds[goal.id];
    const isHovered = hoveredRowId === goal.id;
    const hasLinkedProgress = milestones.length > 0 || childGoals.length > 0 || childTasks.length > 0;

    return (
      <div
        key={goal.id}
        style={{
          borderTop: isFirst ? "none" : `1px solid ${hairline}`,
          transition: "background 0.15s ease",
          background: isExpanded ? (isLight ? "rgba(0, 113, 227, 0.025)" : "rgba(255, 255, 255, 0.02)") : "transparent",
        }}
        onMouseEnter={() => setHoveredRowId(goal.id)}
        onMouseLeave={() => setHoveredRowId((cur) => (cur === goal.id ? null : cur))}
      >
        {/* Compact Row Header */}
        <div
          onClick={() => toggleExpandGoal(goal)}
          style={{
            padding: "14px 18px",
            display: "flex",
            alignItems: "flex-start",
            gap: "14px",
            cursor: "pointer",
          }}
        >
          {/* Apple Reminders Circular Completion Check + Progress Ring */}
          <div
            style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", marginTop: "1px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() =>
                onSaveGoal({
                  ...goal,
                  completed: !goal.completed,
                  updatedAt: new Date().toISOString(),
                })
              }
              title={goal.completed ? "Mark active" : "Mark completed"}
              aria-label={goal.completed ? "Mark goal active" : "Mark goal completed"}
              className="tj-focus-visible"
              style={{
                width: "22px",
                height: "22px",
                borderRadius: "50%",
                border: goal.completed
                  ? `1.5px solid ${successColor}`
                  : `1.5px solid ${hairlineStrong}`,
                background: goal.completed ? successColor : "transparent",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                padding: 0,
                transition: "all 0.15s ease",
              }}
            >
              {goal.completed && <Check size={13} strokeWidth={2.8} />}
            </button>
          </div>

          {/* Center: Title, Short Description & Inline Unboxed Metadata */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span
                style={{
                  fontSize: "14.5px",
                  fontWeight: 600,
                  color: goal.completed ? theme.muted : theme.text,
                  textDecoration: goal.completed ? "line-through" : "none",
                  letterSpacing: "-0.01em",
                }}
              >
                {goal.title}
              </span>
            </div>

            {goal.description && !isExpanded && (
              <p
                style={{
                  margin: "3px 0 0",
                  fontSize: "13px",
                  color: theme.muted,
                  lineHeight: 1.45,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {goal.description}
              </p>
            )}

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "7px",
                flexWrap: "wrap",
                marginTop: "6px",
                fontSize: "12px",
                color: theme.muted,
              }}
            >
              <span style={{ color: catColor.text, fontWeight: 500 }}>{goal.category}</span>
              {goal.targetDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tj-mono" style={{ fontVariantNumeric: "tabular-nums" }}>
                    {formatShortDate(goal.targetDate)}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span style={{ color: getPriorityColor(goal.priority, theme.mode), fontWeight: 500 }}>
                {goal.priority}
              </span>
              {(milestones.length > 0 || childTasks.length > 0 || childGoals.length > 0) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tj-mono" style={{ fontVariantNumeric: "tabular-nums" }}>
                    {prog.sourceLabel}
                  </span>
                </>
              )}
              {parentGoal && (
                <>
                  <span aria-hidden="true">·</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "3px", color: blueAccent }}>
                    <Link2 size={11} /> {parentGoal.title}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Right: Progress Indicator + Action Icons */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              flexShrink: 0,
              marginTop: "2px",
            }}
          >
            {/* Sleek Progress Bar + Circular Ring + % */}
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div
                style={{
                  width: "56px",
                  height: "4px",
                  borderRadius: "2px",
                  background: notebookSubtle,
                  overflow: "hidden",
                }}
                className="hidden sm:block"
              >
                <div
                  style={{
                    width: `${prog.pct}%`,
                    height: "100%",
                    background: prog.pct === 100 ? successColor : blueAccent,
                    borderRadius: "2px",
                    transition: "width 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
                  }}
                />
              </div>

              <CircularProgress
                pct={prog.pct}
                size={20}
                strokeWidth={2.2}
                trackColor={hairline}
                fillColor={prog.pct === 100 ? successColor : blueAccent}
              />

              <span
                className="tj-mono"
                style={{
                  fontSize: "12.5px",
                  fontWeight: 600,
                  color: prog.pct === 100 ? successColor : theme.textSecondary,
                  width: "34px",
                  textAlign: "right",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {prog.pct}%
              </span>
            </div>

            {/* Subtle Edit / Delete Controls */}
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "2px",
                opacity: isHovered || isExpanded ? 1 : 0.45,
                transition: "opacity 0.15s ease",
              }}
            >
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
                  padding: "5px",
                  borderRadius: "6px",
                }}
              >
                <Pencil size={13.5} />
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
                  padding: "5px",
                  borderRadius: "6px",
                }}
              >
                <Trash2 size={13.5} />
              </button>
              <span style={{ color: theme.muted, display: "flex", padding: "3px" }}>
                {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              </span>
            </div>
          </div>
        </div>

        {/* Smooth Expandable Details Drawer */}
        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              style={{ overflow: "hidden" }}
            >
              <div
                style={{
                  padding: "4px 18px 20px 54px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "16px",
                }}
              >
                {/* Detailed Description */}
                {goal.description && (
                  <p
                    style={{
                      margin: 0,
                      fontSize: "13.5px",
                      lineHeight: 1.6,
                      color: theme.textSecondary,
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {goal.description}
                  </p>
                )}

                {/* Deadlines & Progress Adjustment Row */}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    padding: "10px 14px",
                    borderRadius: "10px",
                    background: notebookSubtle,
                    border: `1px solid ${hairline}`,
                    fontSize: "12.5px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: theme.textSecondary }}>
                      <CalendarIcon size={13.5} color={theme.muted} />
                      <span>Deadline: {goal.targetDate ? formatShortDate(goal.targetDate) : "No date"}</span>
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: getPriorityColor(goal.priority, theme.mode) }}>
                      <Flag size={13} />
                      <span>{goal.priority} Priority</span>
                    </span>
                  </div>

                  {!hasLinkedProgress && !goal.completed ? (
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ color: theme.muted }}>Manual progress:</span>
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
                        style={{ width: "120px", accentColor: blueAccent, cursor: "pointer" }}
                      />
                      <span className="tj-mono" style={{ fontWeight: 600, color: theme.text, fontVariantNumeric: "tabular-nums" }}>
                        {goal.manualProgress || 0}%
                      </span>
                    </div>
                  ) : (
                    <span className="tj-mono" style={{ color: theme.muted, fontVariantNumeric: "tabular-nums" }}>
                      Auto-calculated ({prog.pct}% from {prog.sourceLabel})
                    </span>
                  )}
                </div>

                {/* Milestones & Linked Subtasks Grid */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                    gap: "16px",
                  }}
                >
                  {/* Milestones */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={{ fontSize: "12px", fontWeight: 600, color: theme.muted }}>
                      Milestones ({prog.milestonesCompleted}/{prog.milestonesTotal})
                    </div>

                    {milestones.map((m) => (
                      <div
                        key={m.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "8px",
                          padding: "6px 8px",
                          borderRadius: "8px",
                          background: notebookSubtle,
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
                            flex: 1,
                          }}
                        >
                          <span
                            style={{
                              width: "16px",
                              height: "16px",
                              borderRadius: "50%",
                              border: `1.5px solid ${m.completed ? successColor : hairlineStrong}`,
                              background: m.completed ? successColor : "transparent",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: "#fff",
                              flexShrink: 0,
                            }}
                          >
                            {m.completed && <Check size={10} strokeWidth={3} />}
                          </span>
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

                    <div style={{ display: "flex", gap: "6px" }}>
                      <input
                        type="text"
                        placeholder="Add milestone..."
                        value={inlineMilestoneInput[goal.id] || ""}
                        onChange={(e) =>
                          setInlineMilestoneInput((prev) => ({ ...prev, [goal.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addInlineMilestone(goal);
                          }
                        }}
                        style={{ ...inputStyle, padding: "7px 10px", fontSize: "12.5px" }}
                      />
                      <button
                        type="button"
                        onClick={() => addInlineMilestone(goal)}
                        style={{
                          padding: "7px 12px",
                          borderRadius: "8px",
                          background: notebookSubtle,
                          border: `1px solid ${hairlineStrong}`,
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
                  </div>

                  {/* Linked Subtasks & Child Goals */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={{ fontSize: "12px", fontWeight: 600, color: theme.muted }}>
                      Subtasks & Linked Goals ({childTasks.length + childGoals.length})
                    </div>

                    {childGoals.map((cg) => {
                      const cgProg = computeGoalProgress(cg, data.goals, data.tasks);
                      return (
                        <div
                          key={cg.id}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            padding: "6px 10px",
                            borderRadius: "8px",
                            background: notebookSubtle,
                            fontSize: "12.5px",
                            color: theme.textSecondary,
                          }}
                        >
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {cg.title}
                          </span>
                          <span className="tj-mono" style={{ color: blueAccent, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                            {cgProg.pct}%
                          </span>
                        </div>
                      );
                    })}

                    {childTasks.map((ct) => (
                      <div
                        key={ct.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "8px",
                          padding: "6px 8px",
                          borderRadius: "8px",
                          background: notebookSubtle,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleTask(ct.id)}
                          style={{
                            background: "transparent",
                            border: "none",
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            cursor: "pointer",
                            color: ct.completed ? theme.muted : theme.text,
                            fontSize: "13px",
                            textDecoration: ct.completed ? "line-through" : "none",
                            padding: 0,
                            textAlign: "left",
                            flex: 1,
                          }}
                        >
                          <span
                            style={{
                              width: "16px",
                              height: "16px",
                              borderRadius: "50%",
                              border: `1.5px solid ${ct.completed ? successColor : hairlineStrong}`,
                              background: ct.completed ? successColor : "transparent",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: "#fff",
                              flexShrink: 0,
                            }}
                          >
                            {ct.completed && <Check size={10} strokeWidth={3} />}
                          </span>
                          <span>{ct.title}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(ct.id)}
                          title="Delete subtask"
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

                    <div style={{ display: "flex", gap: "6px" }}>
                      <input
                        type="text"
                        placeholder="Add subtask..."
                        value={inlineSubtaskInput[goal.id] || ""}
                        onChange={(e) =>
                          setInlineSubtaskInput((prev) => ({ ...prev, [goal.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addInlineSubtask(goal);
                          }
                        }}
                        style={{ ...inputStyle, padding: "7px 10px", fontSize: "12.5px" }}
                      />
                      <button
                        type="button"
                        onClick={() => addInlineSubtask(goal)}
                        style={{
                          padding: "7px 12px",
                          borderRadius: "8px",
                          background: notebookSubtle,
                          border: `1px solid ${hairlineStrong}`,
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
                  </div>
                </div>

                {/* Notebook Notes Field */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span
                      style={{
                        fontSize: "12px",
                        fontWeight: 600,
                        color: theme.muted,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                    >
                      <FileText size={12.5} /> Notes
                    </span>
                    {savedNoteIndicator === goal.id && (
                      <span style={{ fontSize: "11.5px", color: successColor, fontWeight: 500 }}>
                        Saved
                      </span>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Jot down reflections, adjustments, or key context for this goal..."
                    value={noteDrafts[goal.id] ?? goal.notes ?? ""}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({ ...prev, [goal.id]: e.target.value }))
                    }
                    onBlur={(e) => saveGoalNotes(goal, e.target.value)}
                    style={{
                      ...inputStyle,
                      fontSize: "13px",
                      lineHeight: 1.55,
                      resize: "vertical",
                    }}
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  // Render a single Apple Reminders-style Weekly Task Row
  const renderTaskRow = (task: CommandTask, isFirst: boolean) => {
    const parentGoal = task.parentGoalId ? goalMap.get(task.parentGoalId) : null;
    const catColor = getCategoryColor(task.category, theme.mode);
    const isHovered = hoveredRowId === task.id;

    return (
      <div
        key={task.id}
        style={{
          borderTop: isFirst ? "none" : `1px solid ${hairline}`,
          padding: "13px 18px",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "12px",
          transition: "background 0.15s ease",
        }}
        onMouseEnter={() => setHoveredRowId(task.id)}
        onMouseLeave={() => setHoveredRowId((cur) => (cur === task.id ? null : cur))}
      >
        <div style={{ display: "flex", alignItems: "flex-start", gap: "14px", flex: 1, minWidth: 0 }}>
          <button
            type="button"
            onClick={() => onToggleTask(task.id)}
            aria-label={task.completed ? "Mark task active" : "Mark task completed"}
            className="tj-focus-visible"
            style={{
              width: "21px",
              height: "21px",
              borderRadius: "50%",
              border: task.completed
                ? `1.5px solid ${successColor}`
                : `1.5px solid ${hairlineStrong}`,
              background: task.completed ? successColor : "transparent",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              padding: 0,
              marginTop: "1px",
              flexShrink: 0,
              transition: "all 0.15s ease",
            }}
          >
            {task.completed && <Check size={12.5} strokeWidth={2.8} />}
          </button>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: "14px",
                fontWeight: 500,
                color: task.completed ? theme.muted : theme.text,
                textDecoration: task.completed ? "line-through" : "none",
              }}
            >
              {task.title}
            </div>

            {task.description && (
              <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: theme.muted, lineHeight: 1.45 }}>
                {task.description}
              </p>
            )}

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "7px",
                flexWrap: "wrap",
                marginTop: "5px",
                fontSize: "12px",
                color: theme.muted,
              }}
            >
              <span style={{ color: catColor.text, fontWeight: 500 }}>{task.category}</span>
              {task.dueDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tj-mono" style={{ fontVariantNumeric: "tabular-nums" }}>
                    {formatShortDate(task.dueDate)}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span style={{ color: getPriorityColor(task.priority, theme.mode), fontWeight: 500 }}>
                {task.priority}
              </span>
              {parentGoal && (
                <>
                  <span aria-hidden="true">·</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "3px", color: blueAccent }}>
                    <Link2 size={11} /> {parentGoal.title}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "2px",
            opacity: isHovered ? 1 : 0.45,
            transition: "opacity 0.15s ease",
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            onClick={() => openEditTaskModal(task)}
            title="Edit task"
            className="tj-focus-visible"
            style={{
              background: "transparent",
              border: "none",
              color: theme.muted,
              cursor: "pointer",
              padding: "5px",
              borderRadius: "6px",
            }}
          >
            <Pencil size={13.5} />
          </button>
          <button
            type="button"
            onClick={() => onDeleteTask(task.id)}
            title="Delete task"
            className="tj-focus-visible"
            style={{
              background: "transparent",
              border: "none",
              color: theme.muted,
              cursor: "pointer",
              padding: "5px",
              borderRadius: "6px",
            }}
          >
            <Trash2 size={13.5} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      style={{
        maxWidth: "920px",
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: "22px",
      }}
    >
      {/* 1. MINIMAL PLAN NAVIGATION (Apple/Linear Segmented Bar) */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          borderBottom: `1px solid ${hairline}`,
          paddingBottom: "14px",
        }}
      >
        <div
          role="tablist"
          aria-label="Planning Horizons"
          style={{
            display: "inline-flex",
            padding: "3px",
            borderRadius: "10px",
            background: notebookSubtle,
            border: `1px solid ${hairline}`,
            flexWrap: "wrap",
          }}
        >
          {PLAN_TABS.map((tab) => {
            const active = activeLevel === tab.id;
            const count =
              tab.id === "week"
                ? data.goals.filter((g) => g.level === "week").length + data.tasks.length
                : data.goals.filter((g) => g.level === tab.id).length;

            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => onChangeLevel(tab.id)}
                className="tj-focus-visible"
                style={{
                  padding: "6px 14px",
                  borderRadius: "8px",
                  border: "none",
                  background: active ? notebookSurface : "transparent",
                  color: active ? theme.text : theme.muted,
                  fontSize: "13px",
                  fontWeight: active ? 600 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  boxShadow: active
                    ? isLight
                      ? "0 1px 3px rgba(0,0,0,0.08)"
                      : "0 1px 3px rgba(0,0,0,0.35)"
                    : "none",
                  transition: "all 0.16s cubic-bezier(0.16, 1, 0.3, 1)",
                }}
              >
                <span>{tab.label}</span>
                {count > 0 && (
                  <span
                    className="tj-mono"
                    style={{
                      fontSize: "11px",
                      color: active ? blueAccent : theme.muted,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {activeLevel === "week" && (
            <button
              type="button"
              onClick={openNewTaskModal}
              className="tj-focus-visible"
              style={{
                padding: "7px 14px",
                borderRadius: "9px",
                background: blueAccent,
                color: "#ffffff",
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
              <Plus size={14} /> Add Task
            </button>
          )}
          <button
            type="button"
            onClick={openNewGoalModal}
            className="tj-focus-visible"
            style={{
              padding: "7px 14px",
              borderRadius: "9px",
              background: activeLevel === "week" ? notebookSurface : blueAccent,
              color: activeLevel === "week" ? theme.text : "#ffffff",
              border: activeLevel === "week" ? `1px solid ${hairlineStrong}` : "none",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              whiteSpace: "nowrap",
            }}
          >
            <Plus size={14} /> Add Goal
          </button>
        </div>
      </div>

      {/* 2. SLENDER NOTEBOOK HEADER & PROGRESS SUMMARY */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <div>
            <h2
              className="tj-display"
              style={{
                margin: 0,
                fontSize: "24px",
                fontWeight: 700,
                letterSpacing: "-0.02em",
                color: theme.text,
              }}
            >
              {activeMeta.heading}
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: "13.5px", color: theme.muted }}>
              {activeMeta.subtitle}
            </p>
          </div>

          {/* Minimal Circular Progress + Completed vs Pending */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <CircularProgress
              pct={levelProgress.pct}
              size={36}
              strokeWidth={3.2}
              trackColor={hairline}
              fillColor={levelProgress.pct === 100 && viewCounts.total > 0 ? successColor : blueAccent}
            />
            <div>
              <div
                className="tj-mono"
                style={{
                  fontSize: "17px",
                  fontWeight: 700,
                  color: theme.text,
                  lineHeight: 1.1,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {levelProgress.pct}%
              </div>
              <div
                className="tj-mono"
                style={{
                  fontSize: "11.5px",
                  color: theme.muted,
                  marginTop: "2px",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {viewCounts.completed} done · {viewCounts.pending} pending
              </div>
            </div>
          </div>
        </div>

        {/* Thin, Sleek Progress Bar */}
        <div
          style={{
            height: "3px",
            borderRadius: "2px",
            background: notebookSubtle,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${levelProgress.pct}%`,
              height: "100%",
              background: levelProgress.pct === 100 && viewCounts.total > 0 ? successColor : blueAccent,
              borderRadius: "2px",
              transition: "width 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          />
        </div>

        {/* Minimal Notion-style 12-Month Vision Note (Only on 1 Year Plan) */}
        {activeLevel === "year" && (
          <div
            style={{
              marginTop: "4px",
              padding: "14px 16px",
              borderRadius: "12px",
              background: notebookSurface,
              border: `1px solid ${hairline}`,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
              <span style={{ fontSize: "12px", fontWeight: 600, color: theme.muted }}>
                12-Month Vision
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
                    color: blueAccent,
                    fontSize: "12px",
                    fontWeight: 500,
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  {data.visionStatement ? "Edit" : "Write vision"}
                </button>
              )}
            </div>

            {editingVision ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <textarea
                  rows={2}
                  style={inputStyle}
                  placeholder="Write your overarching 12-month direction..."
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
                      borderRadius: "8px",
                      background: "transparent",
                      border: `1px solid ${hairlineStrong}`,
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
                      borderRadius: "8px",
                      background: blueAccent,
                      border: "none",
                      color: "#fff",
                      fontSize: "12.5px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Save
                  </button>
                </div>
              </div>
            ) : (
              <p
                style={{
                  margin: 0,
                  fontSize: "14px",
                  lineHeight: 1.55,
                  color: data.visionStatement ? theme.text : theme.muted,
                }}
              >
                {data.visionStatement || "Define the core outcome you are building toward this year."}
              </p>
            )}
          </div>
        )}
      </div>

      {/* 3. QUIET CATEGORY & MONTH FILTERS */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "10px",
        }}
      >
        <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
          {(["All", ...COMMAND_CATEGORIES] as Array<"All" | CommandCategory>).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className="tj-focus-visible"
                style={{
                  padding: "5px 11px",
                  borderRadius: "7px",
                  border: "none",
                  background: active ? blueSoft : "transparent",
                  color: active ? blueAccent : theme.muted,
                  fontSize: "12.5px",
                  fontWeight: active ? 600 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  transition: "all 0.15s ease",
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {activeLevel === "month" && (
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <label
              style={{
                fontSize: "12.5px",
                color: theme.muted,
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={showAllMonths}
                onChange={(e) => setShowAllMonths(e.target.checked)}
              />
              All months
            </label>
            {!showAllMonths && (
              <input
                type="month"
                value={selectedMonthKey}
                onChange={(e) => setSelectedMonthKey(e.target.value)}
                style={{
                  padding: "5px 10px",
                  borderRadius: "8px",
                  border: `1px solid ${hairlineStrong}`,
                  background: notebookSurface,
                  color: theme.text,
                  fontSize: "12.5px",
                }}
              />
            )}
          </div>
        )}
      </div>

      {/* 4. WEEKLY TASKS NOTEBOOK LIST (ONLY IN WEEKLY PLAN) */}
      {activeLevel === "week" && (
        <div
          style={{
            background: notebookSurface,
            border: `1px solid ${hairline}`,
            borderRadius: "14px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "13px 18px",
              borderBottom: `1px solid ${hairline}`,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span style={{ fontSize: "13px", fontWeight: 600, color: theme.text }}>
              Tasks
            </span>
            <span className="tj-mono" style={{ fontSize: "12px", color: theme.muted, fontVariantNumeric: "tabular-nums" }}>
              {completedTasks.length} of {filteredTasks.length} completed
            </span>
          </div>

          {filteredTasks.length === 0 ? (
            <div style={{ padding: "28px 18px", textAlign: "center", color: theme.muted }}>
              <p style={{ margin: "0 0 12px", fontSize: "13.5px" }}>
                No weekly tasks yet. Add focused actions with priorities and due dates.
              </p>
              <button
                type="button"
                onClick={openNewTaskModal}
                style={{
                  padding: "7px 15px",
                  borderRadius: "8px",
                  background: blueAccent,
                  color: "#fff",
                  border: "none",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Add First Task
              </button>
            </div>
          ) : (
            <>
              {activeTasks.map((t, i) => renderTaskRow(t, i === 0))}
              {completedTasks.length > 0 && (
                <div
                  style={{
                    borderTop: activeTasks.length > 0 ? `1px solid ${hairline}` : "none",
                    background: isLight ? "rgba(0,0,0,0.015)" : "rgba(255,255,255,0.015)",
                  }}
                >
                  <div
                    style={{
                      padding: "10px 18px",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: theme.muted,
                    }}
                  >
                    Completed Tasks ({completedTasks.length})
                  </div>
                  {completedTasks.map((t) => renderTaskRow(t, false))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 5. GOALS NOTEBOOK LIST (ACTIVE + COLLAPSIBLE COMPLETED) */}
      <div
        style={{
          background: notebookSurface,
          border: `1px solid ${hairline}`,
          borderRadius: "14px",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "13px 18px",
            borderBottom: `1px solid ${hairline}`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: "13px", fontWeight: 600, color: theme.text }}>
            {activeLevel === "week" ? "Weekly Objectives" : "Goals"}
          </span>
          <span className="tj-mono" style={{ fontSize: "12px", color: theme.muted, fontVariantNumeric: "tabular-nums" }}>
            {activeGoals.length} active{completedGoals.length > 0 ? ` · ${completedGoals.length} completed` : ""}
          </span>
        </div>

        {filteredGoals.length === 0 ? (
          <div style={{ padding: "36px 20px", textAlign: "center", color: theme.muted }}>
            <p style={{ margin: "0 0 14px", fontSize: "14px" }}>
              No {activeMeta.heading.toLowerCase()} goals{" "}
              {categoryFilter !== "All" ? `in ${categoryFilter}` : "recorded yet"}.
            </p>
            <button
              type="button"
              onClick={openNewGoalModal}
              className="tj-focus-visible"
              style={{
                padding: "8px 16px",
                borderRadius: "9px",
                background: blueAccent,
                color: "#fff",
                border: "none",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Add Goal
            </button>
          </div>
        ) : (
          <>
            {activeGoals.length === 0 && completedGoals.length > 0 && (
              <div style={{ padding: "20px 18px", fontSize: "13.5px", color: theme.muted, textAlign: "center" }}>
                All goals in this view are completed.
              </div>
            )}
            {activeGoals.map((goal, idx) => renderGoalRow(goal, idx === 0))}

            {completedGoals.length > 0 && (
              <div
                style={{
                  borderTop: activeGoals.length > 0 ? `1px solid ${hairline}` : "none",
                  background: isLight ? "rgba(0,0,0,0.015)" : "rgba(255,255,255,0.015)",
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowCompletedSection((s) => !s)}
                  className="tj-focus-visible"
                  style={{
                    width: "100%",
                    padding: "11px 18px",
                    background: "transparent",
                    border: "none",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    cursor: "pointer",
                    color: theme.muted,
                    fontSize: "12.5px",
                    fontWeight: 600,
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    {showCompletedSection ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    Completed ({completedGoals.length})
                  </span>
                </button>
                {showCompletedSection && completedGoals.map((goal) => renderGoalRow(goal, false))}
              </div>
            )}
          </>
        )}
      </div>

      {/* 6. ELEGANT ADD / EDIT GOAL MODAL */}
      <AnimatePresence>
        {goalModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1000,
              background: theme.modalOverlay,
              backdropFilter: "blur(8px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
            }}
            onClick={() => setGoalModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              style={{
                width: "100%",
                maxWidth: "520px",
                maxHeight: "90vh",
                overflowY: "auto",
                background: notebookSurface,
                border: `1px solid ${hairlineStrong}`,
                borderRadius: "16px",
                padding: "24px",
                boxShadow: theme.shadow,
                color: theme.text,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
                <h3 className="tj-display" style={{ margin: 0, fontSize: "17px", fontWeight: 700 }}>
                  {editingGoal ? "Edit Goal" : `New Goal · ${activeMeta.label}`}
                </h3>
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
                  style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer", padding: "4px" }}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleGoalSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div>
                  <label style={labelStyle}>Title</label>
                  <input
                    type="text"
                    style={inputStyle}
                    placeholder="What do you want to achieve?"
                    value={gTitle}
                    onChange={(e) => setGTitle(e.target.value)}
                    autoFocus
                  />
                </div>

                <div>
                  <label style={labelStyle}>Description</label>
                  <textarea
                    rows={2}
                    style={{ ...inputStyle, resize: "vertical" }}
                    placeholder="Clear scope or measurable outcome..."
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
                    <label style={labelStyle}>Due Date</label>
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
                            {p.title}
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
                      placeholder="Add milestone..."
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
                        borderRadius: "9px",
                        background: notebookSubtle,
                        border: `1px solid ${hairlineStrong}`,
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
                            background: notebookSubtle,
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

                <div>
                  <label style={labelStyle}>Notes</label>
                  <textarea
                    rows={2}
                    style={{ ...inputStyle, resize: "vertical" }}
                    placeholder="Optional notes or reminders..."
                    value={gNotes}
                    onChange={(e) => setGNotes(e.target.value)}
                  />
                </div>

                {gMilestones.length === 0 && (
                  <div>
                    <label style={labelStyle}>Initial Progress ({gManualProgress}%)</label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={gManualProgress}
                      onChange={(e) => setGManualProgress(Number(e.target.value))}
                      style={{ width: "100%", accentColor: blueAccent }}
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
                      borderRadius: "9px",
                      background: "transparent",
                      border: `1px solid ${hairlineStrong}`,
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
                      borderRadius: "9px",
                      background: blueAccent,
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
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 7. ELEGANT ADD / EDIT TASK MODAL */}
      <AnimatePresence>
        {taskModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1000,
              background: theme.modalOverlay,
              backdropFilter: "blur(8px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
            }}
            onClick={() => setTaskModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              style={{
                width: "100%",
                maxWidth: "460px",
                background: notebookSurface,
                border: `1px solid ${hairlineStrong}`,
                borderRadius: "16px",
                padding: "24px",
                boxShadow: theme.shadow,
                color: theme.text,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
                <h3 className="tj-display" style={{ margin: 0, fontSize: "17px", fontWeight: 700 }}>
                  {editingTask ? "Edit Task" : "New Weekly Task"}
                </h3>
                <button
                  type="button"
                  onClick={() => setTaskModalOpen(false)}
                  style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer", padding: "4px" }}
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
                    placeholder="What needs to get done?"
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
                    placeholder="Optional details..."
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
                    <label style={labelStyle}>Due Date</label>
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
                    <option value="">None (Standalone)</option>
                    {data.goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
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
                      borderRadius: "9px",
                      background: "transparent",
                      border: `1px solid ${hairlineStrong}`,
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
                      borderRadius: "9px",
                      background: blueAccent,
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
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
