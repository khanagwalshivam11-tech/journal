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

