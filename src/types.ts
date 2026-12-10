export interface PhaseRecord {
  id: string;
  accountId: string;
  phaseType: "Evaluation" | "Verification" | "Funded" | "Personal" | string;
  status: "ACTIVE" | "PASSED" | "BREACHED";
  startingBalance: number;
  profitTargetPct?: number | null;
  ddlPct?: number | null;
  maxDlPct?: number | null;
  maxDlBasis?: string;
  startDate: string;
  endDate?: string;
  passedAt?: string;
  breachedAt?: string;
  breachReason?: string;
  finalPnL?: number;
  finalReturnPct?: number;
  tradesCount?: number;
  tradingDaysCount?: number;
}

export interface Trade {
  id: string;
  accountId: string;
  phaseId?: string;
  date: string;
  symbol: string;
  direction: "long" | "short";
  entry: number;
  exit: number;
  qty: number;
  stop?: number | null;
  takeProfit?: number | null;
  fees?: number;
  strategies: string[];
  session: string;
  notes: string;
  imageUrl?: string; // Screenshot data URL or image link
  pnl?: number;
  r?: number | null;
  plannedR?: number | null;
  strategy?: string;
}

export interface Account {
  id: string;
  name: string;
  type: string;
  startingBalance: number;
  ddlPct?: number | null;
  maxDlPct?: number | null;
  profitTargetPct?: number | null;
  maxDlBasis?: string;
  phase?: string;
  currentPhaseId?: string;
  phases?: PhaseRecord[];
}

export interface Routine {
  id: string;
  title: string;
  category: "workout" | "study" | "mindset" | "health" | "trading" | "other";
  iconName?: string;
  color?: string;
  targetPerWeek?: number; // default 7 days/week
  createdAt: string;
}

export interface RoutineLog {
  // key format "date_routineId", e.g. "2026-07-31_r1"
  date: string; // "YYYY-MM-DD"
  routineId: string;
  completed: boolean;
  notes?: string;
}

export type ReflectionCategory = "MISTAKE" | "LESSON" | "GOOD_TRADE" | "GRATITUDE";

export interface TradeReferenceInfo {
  tradeId: string;
  tradeNumber?: number;
  symbol: string;
  date: string;
  direction?: "long" | "short";
  pnl?: number;
  r?: number | null;
}

export interface ReflectionEntry {
  id: string;
  createdAt: string; // ISO timestamp
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  text: string; // original verbatim text
  category: ReflectionCategory;
  themeTag: string; // normalized semantic cluster or topic
  actionableReminder?: string;
  accountId?: string;
  tradeId?: string;
  tradeReference?: TradeReferenceInfo;
  isHistoricalBackfill?: boolean;
}

export interface RepeatedMistakeSummary {
  theme: string;
  count: number;
  recentDate: string;
  examples: string[];
  reminder: string;
}

export interface KeyLessonSummary {
  theme: string;
  count: number;
  recentDate: string;
  representativeText: string;
}

export interface PositiveBehaviorSummary {
  theme: string;
  count: number;
  recentDate: string;
  examples: string[];
}

// ============================================================================
// COMMAND CENTER TYPES
// ============================================================================

export type PlanLevel = "year" | "six_month" | "month" | "week";

export type CommandCategory =
  | "Trading"
  | "Business"
  | "Finance"
  | "Learning"
  | "Personal Development"
  | "Other";

export type PriorityLevel = "High" | "Medium" | "Low";

export type IdeaCategory =
  | "Trading"
  | "Strategy"
  | "Business"
  | "Finance"
  | "Learning"
  | "Personal"
  | "Future Plan"
  | "Other";

export interface GoalMilestone {
  id: string;
  title: string;
  completed: boolean;
}

export interface CommandGoal {
  id: string;
  level: PlanLevel;
  title: string;
  description: string;
  notes?: string;
  category: CommandCategory;
  targetDate: string; // YYYY-MM-DD
  priority: PriorityLevel;
  parentGoalId?: string | null; // Links 6M -> 1Y, Month -> 6M/1Y, Week -> Month/6M/1Y
  milestones: GoalMilestone[];
  manualProgress: number; // 0-100 fallback when no milestones or children exist
  completed: boolean;
  monthKey?: string; // e.g. "2026-12" for Monthly Plan scoping
  weekStartDate?: string; // e.g. "2026-12-07" for Weekly Plan scoping
  createdAt: string;
  updatedAt: string;
}

export interface CommandTask {
  id: string;
  title: string;
  description: string;
  priority: PriorityLevel;
  dueDate: string; // YYYY-MM-DD
  completed: boolean;
  parentGoalId?: string | null; // Can link to Week, Month, Six-Month, or Year goal
  category: CommandCategory;
  weekStartDate?: string; // YYYY-MM-DD of Monday
  createdAt: string;
  updatedAt: string;
}

export type CalendarItemKind = "event" | "task" | "reminder";

export interface CalendarEventItem {
  id: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm optional (empty = all day)
  category: CommandCategory;
  priority: PriorityLevel;
  kind: CalendarItemKind;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IdeaNote {
  id: string;
  title: string;
  description: string;
  category: IdeaCategory;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WeeklyReview {
  id: string;
  weekStartDate: string; // YYYY-MM-DD
  weekEndDate: string; // YYYY-MM-DD
  planned: string;
  accomplished: string;
  incomplete: string;
  wentWrong: string;
  improveNextWeek: string;
  completionRateSnapshot: number;
  createdAt: string;
  updatedAt: string;
}

export interface MonthlyReview {
  id: string;
  monthKey: string; // YYYY-MM
  plannedVsAchieved: string;
  completionPct: number;
  majorAchievements: string;
  challenges: string;
  lessonsLearned: string;
  nextMonthFocus: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommandCenterData {
  visionStatement: string;
  goals: CommandGoal[];
  tasks: CommandTask[];
  events: CalendarEventItem[];
  ideas: IdeaNote[];
  weeklyReviews: WeeklyReview[];
  monthlyReviews: MonthlyReview[];
}
