import {
  CommandCenterData,
  CommandGoal,
  CommandTask,
  PlanLevel,
  CommandCategory,
  PriorityLevel,
} from "../types";

export const COMMAND_CENTER_STORAGE_KEY = "tj_command_center_v1";
export const COMMAND_CENTER_THEME_KEY = "tj_command_center_theme_v1";

export const EMPTY_COMMAND_CENTER_DATA: CommandCenterData = {
  visionStatement: "",
  goals: [],
  tasks: [],
  events: [],
  ideas: [],
  weeklyReviews: [],
  monthlyReviews: [],
};

export const COMMAND_CATEGORIES: CommandCategory[] = [
  "Trading",
  "Business",
  "Finance",
  "Learning",
  "Personal Development",
  "Other",
];

export const PRIORITY_LEVELS: PriorityLevel[] = ["High", "Medium", "Low"];

export const MOTIVATIONAL_QUOTES: Array<{ text: string; author: string }> = [
  { text: "Amateurs sit and wait for inspiration, the rest of us just get up and go to work.", author: "Stephen King" },
  { text: "Discipline is choosing between what you want now and what you want most.", author: "Abraham Lincoln" },
  { text: "You do not rise to the level of your goals. You fall to the level of your systems.", author: "James Clear" },
  { text: "The secret of your future is hidden in your daily routine.", author: "Mike Murdock" },
  { text: "Plans are nothing; planning is everything.", author: "Dwight D. Eisenhower" },
  { text: "Small daily improvements over time lead to stunning results.", author: "Robin Sharma" },
  { text: "Focus on the process, and the outcome takes care of itself.", author: "Trading Principle" },
  { text: "Consistency compounds faster than intensity.", author: "Command Principle" },
];

export function createUid(prefix = "cc"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function getMonthKey(dateStr: string = getTodayStr()): string {
  return dateStr.slice(0, 7);
}

/**
 * Returns Monday..Sunday bounds (YYYY-MM-DD) for a given date string
 */
export function getWeekBounds(dateStr: string = getTodayStr()): { start: string; end: string } {
  const d = parseLocalDate(dateStr);
  const day = d.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(d);
  mon.setDate(d.getDate() + diffToMon);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  return { start: toLocalDateStr(mon), end: toLocalDateStr(sun) };
}

export function daysUntil(targetDateStr: string, fromDateStr: string = getTodayStr()): number {
  const target = parseLocalDate(targetDateStr).getTime();
  const from = parseLocalDate(fromDateStr).getTime();
  return Math.round((target - from) / (1000 * 60 * 60 * 24));
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return "No date";
  try {
    const d = parseLocalDate(dateStr);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return dateStr;
  }
}

export function formatLongDate(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const d = parseLocalDate(dateStr);
    return d.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export function loadCommandCenterData(): { data: CommandCenterData; error: string | null } {
  try {
    const raw = localStorage.getItem(COMMAND_CENTER_STORAGE_KEY);
    if (!raw) {
      return { data: EMPTY_COMMAND_CENTER_DATA, error: null };
    }
    const parsed = JSON.parse(raw);
    return {
      data: {
        visionStatement: typeof parsed.visionStatement === "string" ? parsed.visionStatement : "",
        goals: Array.isArray(parsed.goals) ? parsed.goals : [],
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        events: Array.isArray(parsed.events) ? parsed.events : [],
        ideas: Array.isArray(parsed.ideas) ? parsed.ideas : [],
        weeklyReviews: Array.isArray(parsed.weeklyReviews) ? parsed.weeklyReviews : [],
        monthlyReviews: Array.isArray(parsed.monthlyReviews) ? parsed.monthlyReviews : [],
      },
      error: null,
    };
  } catch (e) {
    console.error("Failed to load Command Center data:", e);
    return {
      data: EMPTY_COMMAND_CENTER_DATA,
      error: "Could not read saved Whiteboard data from browser storage.",
    };
  }
}

export function saveCommandCenterData(data: CommandCenterData): string | null {
  try {
    localStorage.setItem(COMMAND_CENTER_STORAGE_KEY, JSON.stringify(data));
    return null;
  } catch (e) {
    console.error("Failed to save Command Center data:", e);
    return "Failed to persist changes to browser storage (quota may be full).";
  }
}

export function loadCommandCenterTheme(): "dark" | "light" {
  try {
    const saved = localStorage.getItem(COMMAND_CENTER_THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {}
  return "dark";
}

export function saveCommandCenterTheme(theme: "dark" | "light"): void {
  try {
    localStorage.setItem(COMMAND_CENTER_THEME_KEY, theme);
  } catch {}
}

// ============================================================================
// INTERCONNECTED PROGRESS PROPAGATION ENGINE
// ============================================================================

export interface GoalProgressResult {
  pct: number;
  sourceLabel: string;
  childGoalsCount: number;
  childTasksCount: number;
  milestonesCompleted: number;
  milestonesTotal: number;
}

export function computeGoalProgress(
  goal: CommandGoal,
  allGoals: CommandGoal[],
  allTasks: CommandTask[],
  visited: Set<string> = new Set()
): GoalProgressResult {
  if (visited.has(goal.id)) {
    return {
      pct: goal.completed ? 100 : goal.manualProgress || 0,
      sourceLabel: "Manual",
      childGoalsCount: 0,
      childTasksCount: 0,
      milestonesCompleted: 0,
      milestonesTotal: 0,
    };
  }
  const nextVisited = new Set(visited);
  nextVisited.add(goal.id);

  const childGoals = allGoals.filter((g) => g.parentGoalId === goal.id);
  const childTasks = allTasks.filter((t) => t.parentGoalId === goal.id);
  const milestones = goal.milestones || [];
  const milestonesCompleted = milestones.filter((m) => m.completed).length;

  if (goal.completed) {
    return {
      pct: 100,
      sourceLabel: "Completed",
      childGoalsCount: childGoals.length,
      childTasksCount: childTasks.length,
      milestonesCompleted,
      milestonesTotal: milestones.length,
    };
  }

  const totalUnits = milestones.length + childGoals.length + childTasks.length;

  if (totalUnits === 0) {
    const clamped = Math.max(0, Math.min(100, Math.round(goal.manualProgress || 0)));
    return {
      pct: clamped,
      sourceLabel: "Manual",
      childGoalsCount: 0,
      childTasksCount: 0,
      milestonesCompleted: 0,
      milestonesTotal: 0,
    };
  }

  let sumPct = 0;
  milestones.forEach((m) => {
    sumPct += m.completed ? 100 : 0;
  });
  childGoals.forEach((cg) => {
    sumPct += computeGoalProgress(cg, allGoals, allTasks, nextVisited).pct;
  });
  childTasks.forEach((ct) => {
    sumPct += ct.completed ? 100 : 0;
  });

  const parts: string[] = [];
  if (milestones.length > 0) parts.push(`${milestonesCompleted}/${milestones.length} milestones`);
  if (childGoals.length > 0) parts.push(`${childGoals.length} linked ${childGoals.length === 1 ? "goal" : "goals"}`);
  if (childTasks.length > 0) {
    const doneTasks = childTasks.filter((t) => t.completed).length;
    parts.push(`${doneTasks}/${childTasks.length} tasks`);
  }

  return {
    pct: Math.round(sumPct / totalUnits),
    sourceLabel: parts.join(" · "),
    childGoalsCount: childGoals.length,
    childTasksCount: childTasks.length,
    milestonesCompleted,
    milestonesTotal: milestones.length,
  };
}

export function computeLevelProgress(
  level: PlanLevel,
  allGoals: CommandGoal[],
  allTasks: CommandTask[]
): { pct: number; totalItems: number; completedItems: number } {
  const levelGoals = allGoals.filter((g) => g.level === level);
  if (level === "week") {
    const bounds = getWeekBounds();
    const weekTasks = allTasks.filter(
      (t) =>
        (t.dueDate >= bounds.start && t.dueDate <= bounds.end) ||
        t.weekStartDate === bounds.start
    );
    // If there are tasks in the current week, combine them with weekly goals; otherwise use all tasks + weekly goals
    const relevantTasks = weekTasks.length > 0 ? weekTasks : allTasks;
    const total = levelGoals.length + relevantTasks.length;
    if (total === 0) return { pct: 0, totalItems: 0, completedItems: 0 };

    let sum = 0;
    let done = 0;
    levelGoals.forEach((g) => {
      const p = computeGoalProgress(g, allGoals, allTasks).pct;
      sum += p;
      if (p === 100) done++;
    });
    relevantTasks.forEach((t) => {
      if (t.completed) {
        sum += 100;
        done++;
      }
    });
    return { pct: Math.round(sum / total), totalItems: total, completedItems: done };
  }

  if (levelGoals.length === 0) return { pct: 0, totalItems: 0, completedItems: 0 };
  let sum = 0;
  let done = 0;
  levelGoals.forEach((g) => {
    const p = computeGoalProgress(g, allGoals, allTasks).pct;
    sum += p;
    if (p === 100) done++;
  });
  return {
    pct: Math.round(sum / levelGoals.length),
    totalItems: levelGoals.length,
    completedItems: done,
  };
}

export function computeMonthProgress(
  monthKey: string,
  allGoals: CommandGoal[],
  allTasks: CommandTask[]
): { pct: number; totalItems: number; completedItems: number } {
  const monthlyGoals = allGoals.filter(
    (g) => g.level === "month" && (g.monthKey === monthKey || g.targetDate.startsWith(monthKey))
  );
  const targetGoals = monthlyGoals.length > 0 ? monthlyGoals : allGoals.filter((g) => g.level === "month");
  if (targetGoals.length === 0) return { pct: 0, totalItems: 0, completedItems: 0 };

  let sum = 0;
  let done = 0;
  targetGoals.forEach((g) => {
    const p = computeGoalProgress(g, allGoals, allTasks).pct;
    sum += p;
    if (p === 100) done++;
  });
  return {
    pct: Math.round(sum / targetGoals.length),
    totalItems: targetGoals.length,
    completedItems: done,
  };
}

export interface SynchronizedDeadlineItem {
  id: string;
  sourceType: "goal" | "task";
  sourceId: string;
  levelLabel: string;
  title: string;
  description: string;
  date: string;
  category: CommandCategory;
  priority: PriorityLevel;
  completed: boolean;
  progressPct?: number;
  parentGoalTitle?: string;
}

export function getSynchronizedDeadlines(data: CommandCenterData): SynchronizedDeadlineItem[] {
  const goalMap = new Map(data.goals.map((g) => [g.id, g]));
  const items: SynchronizedDeadlineItem[] = [];

  const levelNames: Record<PlanLevel, string> = {
    year: "1-Year Goal",
    six_month: "6-Month Goal",
    month: "Monthly Goal",
    week: "Weekly Goal",
  };

  data.goals.forEach((g) => {
    if (!g.targetDate) return;
    const prog = computeGoalProgress(g, data.goals, data.tasks);
    items.push({
      id: `deadline_goal_${g.id}`,
      sourceType: "goal",
      sourceId: g.id,
      levelLabel: levelNames[g.level],
      title: g.title,
      description: g.description,
      date: g.targetDate,
      category: g.category,
      priority: g.priority,
      completed: g.completed || prog.pct === 100,
      progressPct: prog.pct,
      parentGoalTitle: g.parentGoalId ? goalMap.get(g.parentGoalId)?.title : undefined,
    });
  });

  data.tasks.forEach((t) => {
    if (!t.dueDate) return;
    items.push({
      id: `deadline_task_${t.id}`,
      sourceType: "task",
      sourceId: t.id,
      levelLabel: "Weekly Task",
      title: t.title,
      description: t.description,
      date: t.dueDate,
      category: t.category,
      priority: t.priority,
      completed: t.completed,
      parentGoalTitle: t.parentGoalId ? goalMap.get(t.parentGoalId)?.title : undefined,
    });
  });

  return items.sort((a, b) => a.date.localeCompare(b.date));
}
