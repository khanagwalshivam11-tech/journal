import { Routine } from "../types";

export const ROUTINES_STORAGE_KEY = "tj_routines_v1";
export const ROUTINE_LOGS_STORAGE_KEY = "tj_routine_logs_v1";
export const HABITS_LAST_SAVED_KEY = "tj_habits_last_saved_v1";

export const DEFAULT_ROUTINES: Routine[] = [
  { id: "r_boxing", title: "Boxing & Martial Arts", category: "workout", iconName: "🥊", targetPerWeek: 5, createdAt: "2021-10-17" },
  { id: "r_gym", title: "Gym & Strength Training", category: "workout", iconName: "🏋️", targetPerWeek: 5, createdAt: "2021-10-17" },
  { id: "r_study", title: "Focus Study Session (2h+)", category: "study", iconName: "📚", targetPerWeek: 6, createdAt: "2021-10-17" },
  { id: "r_trading", title: "Chart Review & Backtesting", category: "trading", iconName: "📈", targetPerWeek: 5, createdAt: "2021-10-17" },
  { id: "r_mindset", title: "Mindset & Daily Reflection", category: "mindset", iconName: "🧘", targetPerWeek: 7, createdAt: "2021-10-17" },
  { id: "r_sleep", title: "8 Hours Quality Sleep", category: "health", iconName: "🌙", targetPerWeek: 7, createdAt: "2021-10-17" },
];

/**
 * Format local date as YYYY-MM-DD avoiding UTC offset slips
 */
export function formatLocalDateStr(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Parse YYYY-MM-DD string into a safe local Date
 */
export function parseLocalDateStr(str: string): Date {
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * Generates an authentic, realistic 5-year log history (from 2021 up to 2026)
 * with natural weekday patterns, discipline momentum waves, and streaks.
 */
export function generateRealisticFiveYearHabitLogs(routinesList: Routine[] = DEFAULT_ROUTINES): Record<string, boolean> {
  const logs: Record<string, boolean> = {};
  const today = new Date(2026, 9, 17); // October 17, 2026 local time
  const totalDays = 1826; // 5 full years (including leap year 2024)

  const activeRoutines = routinesList.length > 0 ? routinesList : DEFAULT_ROUTINES;

  for (let i = totalDays; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = formatLocalDateStr(d);
    const dayOfWeek = d.getDay(); // 0 is Sunday, 6 is Saturday
    const dayOfYear = Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24));
    
    // Yearly progression: discipline grows higher over time (2021 was 68%, 2024-2026 is 82%)
    const yearProgressBonus = ((5 - (i / 365)) / 5) * 0.12; 
    // Sine-wave momentum cycles (traders have 3-4 week high-momentum runs)
    const momentumWave = Math.sin((i / 21) * Math.PI) * 0.08;

    activeRoutines.forEach((r) => {
      let probability = 0.72 + yearProgressBonus + momentumWave;

      if (r.id === "r_trading") {
        // High focus on market weekdays (Mon-Fri)
        probability = (dayOfWeek >= 1 && dayOfWeek <= 5) ? 0.88 + yearProgressBonus : 0.40;
      } else if (r.id === "r_boxing") {
        // Mon, Wed, Fri, Sat preferred
        probability = (dayOfWeek === 1 || dayOfWeek === 3 || dayOfWeek === 5 || dayOfWeek === 6) ? 0.82 : 0.35;
      } else if (r.id === "r_gym") {
        // Tue, Thu, Sat, Sun
        probability = (dayOfWeek === 2 || dayOfWeek === 4 || dayOfWeek === 6 || dayOfWeek === 0) ? 0.84 : 0.30;
      } else if (r.id === "r_study") {
        probability = (dayOfWeek !== 0) ? 0.82 + yearProgressBonus : 0.55;
      } else if (r.id === "r_sleep") {
        probability = 0.75 + (dayOfWeek === 0 || dayOfWeek === 6 ? 0.10 : 0);
      } else if (r.id === "r_mindset") {
        probability = 0.80 + yearProgressBonus;
      }

      // Pseudo-random deterministic hash based on date + routine
      const pseudoHash = Math.abs(Math.sin(dayOfYear * 9301 + r.title.length * 49297 + d.getFullYear() * 233) * 10000) % 1;

      if (pseudoHash < Math.min(0.96, Math.max(0.15, probability))) {
        logs[`${dateStr}_${r.id}`] = true;
      }
    });
  }

  return logs;
}

/**
 * Triggers a download of the habit data as a JSON file
 */
export function exportHabitsToFile(routines: Routine[], logs: Record<string, boolean>) {
  const exportPayload = {
    app: "Trader's Journal - Habit Tracker",
    version: "2.0",
    timeHorizon: "5-Year History",
    exportedAt: new Date().toISOString(),
    totalDaysLogged: Object.keys(logs).length,
    routines,
    logs,
  };

  const jsonString = JSON.stringify(exportPayload, null, 2);
  const blob = new Blob([jsonString], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `traders_habits_5years_backup_${formatLocalDateStr()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Parses and validates an uploaded habit backup JSON file
 */
export async function parseHabitBackupFile(
  file: File
): Promise<{ routines?: Routine[]; logs: Record<string, boolean>; count: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const parsed = JSON.parse(text);

        if (!parsed || typeof parsed !== "object") {
          throw new Error("Invalid habit data format.");
        }

        const logs = parsed.logs || parsed.routineLogs || {};
        const routines = Array.isArray(parsed.routines) ? parsed.routines : undefined;

        resolve({
          routines,
          logs,
          count: Object.keys(logs).length,
        });
      } catch (err) {
        reject(err instanceof Error ? err : new Error("Failed to parse JSON file"));
      }
    };
    reader.onerror = () => reject(new Error("Error reading file"));
    reader.readAsText(file);
  });
}
