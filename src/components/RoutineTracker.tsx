import React, { useState, useEffect, useMemo, useRef } from "react";
import { Routine } from "../types";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import {
  ROUTINES_STORAGE_KEY,
  ROUTINE_LOGS_STORAGE_KEY,
  DEFAULT_ROUTINES,
  formatLocalDateStr,
  parseLocalDateStr,
  generateRealisticFiveYearHabitLogs,
  exportHabitsToFile,
  parseHabitBackupFile,
} from "../utils/habitStorage";

export const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  workout: { bg: "rgba(245, 158, 11, 0.12)", text: "#f59e0b", border: "#f59e0b" },
  study: { bg: "rgba(99, 102, 241, 0.12)", text: "#818cf8", border: "#6366f1" },
  trading: { bg: "rgba(16, 185, 129, 0.12)", text: "#10b981", border: "#10b981" },
  mindset: { bg: "rgba(236, 72, 153, 0.12)", text: "#f472b6", border: "#ec4899" },
  health: { bg: "rgba(14, 165, 233, 0.12)", text: "#38bdf8", border: "#0ea5e9" },
  other: { bg: "rgba(156, 163, 175, 0.12)", text: "#9ca3af", border: "#6b7280" },
};

export type GraphRangeType = "7D" | "14D" | "30D" | "90D" | "180D" | "1Y" | "3Y" | "5Y" | "2026" | "2025" | "2024" | "2023" | "2022" | "2021";
export type ViewModeType = "trend" | "heatmap" | "breakdown";

interface AggregatedPoint {
  key: string;
  displayLabel: string;
  subLabel?: string;
  isYearBoundary?: boolean;
  yearNumber?: number;
  pct: number;
  completedCount: number;
  totalPossible: number;
  perfectDaysCount: number;
  daysInBucket: number;
  dateSample: string;
  items: string[];
}

export const RoutineTracker: React.FC = () => {
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [logs, setLogs] = useState<Record<string, boolean>>({});
  const [selectedDate, setSelectedDate] = useState<string>(formatLocalDateStr());
  const [loaded, setLoaded] = useState(false);

  // Persistence & Save feedback state
  const [lastSavedTime, setLastSavedTime] = useState<string>("");
  const [saveFlash, setSaveFlash] = useState(false);
  const [manualSaveMsg, setManualSaveMsg] = useState<string | null>(null);

  // Graph Range & View controls
  const [graphRange, setGraphRange] = useState<GraphRangeType>("5Y");
  const [viewMode, setViewMode] = useState<ViewModeType>("trend");
  const [hoveredDataPoint, setHoveredDataPoint] = useState<{
    point: AggregatedPoint;
    x: number;
    y: number;
  } | null>(null);

  // Modals & form state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBackupMenu, setShowBackupMenu] = useState(false);
  const [showSeedConfirmModal, setShowSeedConfirmModal] = useState(false);
  const [showClearConfirmModal, setShowClearConfirmModal] = useState(false);
  const [routineToDelete, setRoutineToDelete] = useState<Routine | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<Routine["category"]>("workout");
  const [newIcon, setNewIcon] = useState("⚡");
  const [newTarget, setNewTarget] = useState("7");

  // Load data on Mount with automatic starter data for 5-year visualization if empty
  useEffect(() => {
    try {
      const savedR = localStorage.getItem(ROUTINES_STORAGE_KEY);
      let initialRoutines: Routine[] = DEFAULT_ROUTINES;
      if (savedR) {
        try {
          initialRoutines = JSON.parse(savedR);
        } catch {
          initialRoutines = DEFAULT_ROUTINES;
        }
      }
      setRoutines(initialRoutines);

      const savedL = localStorage.getItem(ROUTINE_LOGS_STORAGE_KEY);
      if (savedL) {
        try {
          const parsedLogs = JSON.parse(savedL);
          setLogs(parsedLogs);
        } catch {
          setLogs({});
        }
      } else {
        // Pre-seed realistic 5-year habit data so the user can immediately see and explore the 5-year graph
        const realistic5YearLogs = generateRealisticFiveYearHabitLogs(initialRoutines);
        setLogs(realistic5YearLogs);
        localStorage.setItem(ROUTINE_LOGS_STORAGE_KEY, JSON.stringify(realistic5YearLogs));
      }

      setLastSavedTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    } catch (e) {
      console.error("Failed to initialize habit storage", e);
      setRoutines(DEFAULT_ROUTINES);
      setLogs({});
    }
    setLoaded(true);
  }, []);

  // Save routines to localStorage whenever they change
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(ROUTINES_STORAGE_KEY, JSON.stringify(routines));
      triggerSaveFlash();
    } catch (e) {
      console.error("Error saving routines", e);
    }
  }, [routines, loaded]);

  // Save logs to localStorage whenever they change
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(ROUTINE_LOGS_STORAGE_KEY, JSON.stringify(logs));
      triggerSaveFlash();
    } catch (e) {
      console.error("Error saving routine logs", e);
    }
  }, [logs, loaded]);

  const triggerSaveFlash = () => {
    setLastSavedTime(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    setSaveFlash(true);
    const timer = setTimeout(() => setSaveFlash(false), 1200);
    return () => clearTimeout(timer);
  };

  // Toggle routine on the selected date
  const toggleRoutine = (routineId: string) => {
    const key = `${selectedDate}_${routineId}`;
    setLogs((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = true;
      }
      return next;
    });
  };

  // Mark all routines done for selected date
  const handleMarkAllDone = () => {
    setLogs((prev) => {
      const next = { ...prev };
      routines.forEach((r) => {
        next[`${selectedDate}_${r.id}`] = true;
      });
      return next;
    });
    setManualSaveMsg("All habits marked completed for " + selectedDate);
    setTimeout(() => setManualSaveMsg(null), 2500);
  };

  // Reset all routines for selected date
  const handleClearCurrentDate = () => {
    setLogs((prev) => {
      const next = { ...prev };
      routines.forEach((r) => {
        delete next[`${selectedDate}_${r.id}`];
      });
      return next;
    });
  };

  // Manual explicit save button
  const handleManualSave = () => {
    try {
      localStorage.setItem(ROUTINES_STORAGE_KEY, JSON.stringify(routines));
      localStorage.setItem(ROUTINE_LOGS_STORAGE_KEY, JSON.stringify(logs));
      triggerSaveFlash();
      setManualSaveMsg("✓ All habit data saved to storage!");
      setTimeout(() => setManualSaveMsg(null), 2500);
    } catch {
      setManualSaveMsg("⚠️ Error saving to storage.");
      setTimeout(() => setManualSaveMsg(null), 2500);
    }
  };

  // Export JSON Backup
  const handleExportBackup = () => {
    exportHabitsToFile(routines, logs);
    setShowBackupMenu(false);
  };

  // Import JSON Backup
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await parseHabitBackupFile(file);
      if (res.routines && res.routines.length > 0) {
        setRoutines(res.routines);
      }
      setLogs(res.logs);
      setManualSaveMsg(`✓ Successfully imported ${res.count} habit logs!`);
      setTimeout(() => setManualSaveMsg(null), 3000);
    } catch (err) {
      alert("Failed to import habits file: " + (err instanceof Error ? err.message : "Invalid JSON"));
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
      setShowBackupMenu(false);
    }
  };

  // Seed / Regenerate 5-Year Realistic History
  const handleConfirmSeedFiveYears = () => {
    const newLogs = generateRealisticFiveYearHabitLogs(routines);
    setLogs(newLogs);
    localStorage.setItem(ROUTINE_LOGS_STORAGE_KEY, JSON.stringify(newLogs));
    setShowSeedConfirmModal(false);
    setShowBackupMenu(false);
    setManualSaveMsg("✓ Realistic 5-year habit history generated!");
    setTimeout(() => setManualSaveMsg(null), 3000);
  };

  // Clear all logs
  const handleConfirmClearLogs = () => {
    setLogs({});
    localStorage.setItem(ROUTINE_LOGS_STORAGE_KEY, JSON.stringify({}));
    setShowClearConfirmModal(false);
    setShowBackupMenu(false);
    setManualSaveMsg("Cleared all habit logs.");
    setTimeout(() => setManualSaveMsg(null), 2500);
  };

  // Add custom routine
  const handleAddRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: Routine = {
      id: "r_" + Math.random().toString(36).slice(2, 9),
      title: newTitle.trim(),
      category: newCategory,
      iconName: newIcon.trim() || "📌",
      targetPerWeek: parseInt(newTarget) || 7,
      createdAt: formatLocalDateStr(),
    };
    setRoutines((prev) => [...prev, item]);
    setNewTitle("");
    setShowAddModal(false);
  };

  const confirmDeleteRoutine = () => {
    if (!routineToDelete) return;
    setRoutines((prev) => prev.filter((r) => r.id !== routineToDelete.id));
    setRoutineToDelete(null);
  };

  // Quick 7-day strip around today
  const past7Days = useMemo(() => {
    const list: string[] = [];
    const base = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(d.getDate() - i);
      list.push(formatLocalDateStr(d));
    }
    return list;
  }, []);

  // Calculate current and best streak per routine over the full 5-year history
  const routineStreaks = useMemo(() => {
    const todayStr = formatLocalDateStr();
    const streaks: Record<string, { current: number; best: number }> = {};

    routines.forEach((r) => {
      let current = 0;
      let best = 0;
      let temp = 0;

      // Current streak: look back from today
      const checkDate = new Date();
      const isTodayChecked = !!logs[`${todayStr}_${r.id}`];

      if (!isTodayChecked) {
        checkDate.setDate(checkDate.getDate() - 1);
      }

      while (true) {
        const dStr = formatLocalDateStr(checkDate);
        if (logs[`${dStr}_${r.id}`]) {
          current++;
          checkDate.setDate(checkDate.getDate() - 1);
        } else {
          break;
        }
      }

      // Best streak over the last 1,826 days (5 years)
      const scanDate = new Date();
      scanDate.setDate(scanDate.getDate() - 1826);
      const endScan = new Date();

      while (scanDate <= endScan) {
        const dStr = formatLocalDateStr(scanDate);
        if (logs[`${dStr}_${r.id}`]) {
          temp++;
          if (temp > best) best = temp;
        } else {
          temp = 0;
        }
        scanDate.setDate(scanDate.getDate() + 1);
      }

      streaks[r.id] = { current, best: Math.max(best, current) };
    });

    return streaks;
  }, [routines, logs]);

  // Selected date completion stats
  const completedTodayCount = routines.filter((r) => !!logs[`${selectedDate}_${r.id}`]).length;
  const totalRoutines = routines.length;
  const todayPercentage = totalRoutines > 0 ? Math.round((completedTodayCount / totalRoutines) * 100) : 0;

  // 5-Year Global Macro Metrics
  const macro5YearStats = useMemo(() => {
    const totalDays = 1826;
    let daysWithLogs = 0;
    let totalChecks = 0;
    let perfectDays = 0;
    const yearStats: Record<number, { checks: number; totalPossible: number }> = {};

    const scanDate = new Date();
    scanDate.setDate(scanDate.getDate() - totalDays);
    const endScan = new Date();

    while (scanDate <= endScan) {
      const dStr = formatLocalDateStr(scanDate);
      const y = scanDate.getFullYear();
      let dayChecks = 0;

      routines.forEach((r) => {
        if (logs[`${dStr}_${r.id}`]) {
          dayChecks++;
          totalChecks++;
        }
      });

      if (dayChecks > 0) daysWithLogs++;
      if (dayChecks === routines.length && routines.length > 0) perfectDays++;

      if (!yearStats[y]) yearStats[y] = { checks: 0, totalPossible: 0 };
      yearStats[y].checks += dayChecks;
      yearStats[y].totalPossible += routines.length;

      scanDate.setDate(scanDate.getDate() + 1);
    }

    const totalPossibleChecks = totalDays * (routines.length || 1);
    const overallAvg = totalPossibleChecks > 0 ? Math.round((totalChecks / totalPossibleChecks) * 100) : 0;

    // Find best year
    let bestYear = 2026;
    let bestYearAvg = 0;
    Object.entries(yearStats).forEach(([year, s]) => {
      const avg = s.totalPossible > 0 ? Math.round((s.checks / s.totalPossible) * 100) : 0;
      if (avg > bestYearAvg) {
        bestYearAvg = avg;
        bestYear = parseInt(year);
      }
    });

    // Overall max streak across all habits
    let overallBestStreak = 0;
    (Object.values(routineStreaks) as Array<{ current: number; best: number }>).forEach((s) => {
      if (s.best > overallBestStreak) overallBestStreak = s.best;
    });

    return {
      overallAvg,
      daysWithLogs,
      perfectDays,
      totalChecks,
      bestYear,
      bestYearAvg,
      overallBestStreak,
    };
  }, [routines, logs, routineStreaks]);

  // =========================================================================
  // HIGH PRECISION GRAPH DATA AGGREGATION (Supports 7D up to 5 FULL YEARS)
  // =========================================================================
  const graphPoints = useMemo<AggregatedPoint[]>(() => {
    if (routines.length === 0) return [];

    const baseToday = new Date();

    // 1) DAILY RESOLUTION (7D, 14D, 30D, 90D)
    if (graphRange === "7D" || graphRange === "14D" || graphRange === "30D" || graphRange === "90D") {
      const count = graphRange === "7D" ? 7 : graphRange === "14D" ? 14 : graphRange === "30D" ? 30 : 90;
      const points: AggregatedPoint[] = [];

      for (let i = count - 1; i >= 0; i--) {
        const d = new Date(baseToday);
        d.setDate(d.getDate() - i);
        const dateStr = formatLocalDateStr(d);

        let completed = 0;
        const items: string[] = [];
        routines.forEach((r) => {
          if (logs[`${dateStr}_${r.id}`]) {
            completed++;
            items.push(`${r.iconName} ${r.title}`);
          }
        });

        const pct = Math.round((completed / routines.length) * 100);

        points.push({
          key: dateStr,
          displayLabel: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
          subLabel: d.toLocaleDateString(undefined, { weekday: "short" }),
          pct,
          completedCount: completed,
          totalPossible: routines.length,
          perfectDaysCount: pct === 100 ? 1 : 0,
          daysInBucket: 1,
          dateSample: dateStr,
          items,
        });
      }
      return points;
    }

    // 2) WEEKLY RESOLUTION (180D ~ 26 weeks, 1Y ~ 52 weeks)
    if (graphRange === "180D" || graphRange === "1Y") {
      const totalWeeks = graphRange === "180D" ? 26 : 52;
      const points: AggregatedPoint[] = [];

      for (let w = totalWeeks - 1; w >= 0; w--) {
        const weekEnd = new Date(baseToday);
        weekEnd.setDate(weekEnd.getDate() - w * 7);
        const weekStart = new Date(weekEnd);
        weekStart.setDate(weekStart.getDate() - 6);

        let totalCompleted = 0;
        let totalPossible = 0;
        let perfectDays = 0;
        const itemsMap: Record<string, number> = {};

        for (let dIdx = 0; dIdx < 7; dIdx++) {
          const day = new Date(weekStart);
          day.setDate(day.getDate() + dIdx);
          const dStr = formatLocalDateStr(day);

          let dayCompleted = 0;
          routines.forEach((r) => {
            if (logs[`${dStr}_${r.id}`]) {
              dayCompleted++;
              totalCompleted++;
              itemsMap[r.title] = (itemsMap[r.title] || 0) + 1;
            }
          });
          totalPossible += routines.length;
          if (dayCompleted === routines.length && routines.length > 0) perfectDays++;
        }

        const pct = totalPossible > 0 ? Math.round((totalCompleted / totalPossible) * 100) : 0;
        const topHabits = Object.entries(itemsMap)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([name, count]) => `${name} (${count}x)`);

        points.push({
          key: `week_${w}`,
          displayLabel: weekStart.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
          subLabel: `Week of ${weekStart.toLocaleDateString(undefined, { month: "numeric", day: "numeric" })}`,
          pct,
          completedCount: totalCompleted,
          totalPossible,
          perfectDaysCount: perfectDays,
          daysInBucket: 7,
          dateSample: formatLocalDateStr(weekStart),
          items: topHabits,
        });
      }
      return points;
    }

    // 3) FULL 5-YEAR MACRO TIMELINE (5Y = 60 Months, 3Y = 36 Months)
    if (graphRange === "5Y" || graphRange === "3Y") {
      const totalMonths = graphRange === "5Y" ? 60 : 36;
      const points: AggregatedPoint[] = [];

      for (let m = totalMonths - 1; m >= 0; m--) {
        // Compute target year and month
        const targetDate = new Date(baseToday.getFullYear(), baseToday.getMonth() - m, 1);
        const year = targetDate.getFullYear();
        const month = targetDate.getMonth();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        let totalCompleted = 0;
        let totalPossible = 0;
        let perfectDays = 0;
        const itemsMap: Record<string, number> = {};

        for (let day = 1; day <= daysInMonth; day++) {
          const currentDay = new Date(year, month, day);
          if (currentDay > baseToday) break; // Don't scan future days

          const dStr = formatLocalDateStr(currentDay);
          let dayCompleted = 0;

          routines.forEach((r) => {
            if (logs[`${dStr}_${r.id}`]) {
              dayCompleted++;
              totalCompleted++;
              itemsMap[r.title] = (itemsMap[r.title] || 0) + 1;
            }
          });

          totalPossible += routines.length;
          if (dayCompleted === routines.length && routines.length > 0) perfectDays++;
        }

        const pct = totalPossible > 0 ? Math.round((totalCompleted / totalPossible) * 100) : 0;
        const topHabits = Object.entries(itemsMap)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([name, count]) => `${name} (${count}d)`);

        const isJanuary = month === 0;

        points.push({
          key: `${year}-${String(month + 1).padStart(2, "0")}`,
          displayLabel: targetDate.toLocaleDateString(undefined, { month: "short" }),
          subLabel: String(year),
          isYearBoundary: isJanuary,
          yearNumber: year,
          pct,
          completedCount: totalCompleted,
          totalPossible,
          perfectDaysCount: perfectDays,
          daysInBucket: daysInMonth,
          dateSample: formatLocalDateStr(new Date(year, month, 15)),
          items: topHabits,
        });
      }
      return points;
    }

    // 4) SPECIFIC YEAR VIEW (2026, 2025, 2024, 2023, 2022, 2021)
    const specificYear = parseInt(graphRange);
    if (!isNaN(specificYear)) {
      const points: AggregatedPoint[] = [];

      for (let month = 0; month < 12; month++) {
        const monthDate = new Date(specificYear, month, 1);
        if (monthDate > baseToday) break;

        const daysInMonth = new Date(specificYear, month + 1, 0).getDate();
        let totalCompleted = 0;
        let totalPossible = 0;
        let perfectDays = 0;
        const itemsMap: Record<string, number> = {};

        for (let day = 1; day <= daysInMonth; day++) {
          const currentDay = new Date(specificYear, month, day);
          if (currentDay > baseToday) break;

          const dStr = formatLocalDateStr(currentDay);
          let dayCompleted = 0;

          routines.forEach((r) => {
            if (logs[`${dStr}_${r.id}`]) {
              dayCompleted++;
              totalCompleted++;
              itemsMap[r.title] = (itemsMap[r.title] || 0) + 1;
            }
          });

          totalPossible += routines.length;
          if (dayCompleted === routines.length && routines.length > 0) perfectDays++;
        }

        const pct = totalPossible > 0 ? Math.round((totalCompleted / totalPossible) * 100) : 0;
        const topHabits = Object.entries(itemsMap)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([name, count]) => `${name} (${count}d)`);

        points.push({
          key: `${specificYear}-${String(month + 1).padStart(2, "0")}`,
          displayLabel: monthDate.toLocaleDateString(undefined, { month: "short" }),
          subLabel: String(specificYear),
          pct,
          completedCount: totalCompleted,
          totalPossible,
          perfectDaysCount: perfectDays,
          daysInBucket: daysInMonth,
          dateSample: formatLocalDateStr(new Date(specificYear, month, 15)),
          items: topHabits,
        });
      }
      return points;
    }

    return [];
  }, [graphRange, routines, logs]);

  // Overall average in current active graph window
  const activeAvgCompletionPct = useMemo(() => {
    if (graphPoints.length === 0) return 0;
    return Math.round(graphPoints.reduce((acc, curr) => acc + curr.pct, 0) / graphPoints.length);
  }, [graphPoints]);

  const activePerfectDaysCount = useMemo(() => {
    return graphPoints.reduce((acc, curr) => acc + curr.perfectDaysCount, 0);
  }, [graphPoints]);

  // 5 Years list for Matrix & Heatmap
  const past5YearsList = [2026, 2025, 2024, 2023, 2022, 2021];

  // Category completion rates over 5 years
  const category5YearBreakdown = useMemo(() => {
    const totalDays = 1826;
    const stats: Record<string, { totalPossible: number; completed: number }> = {};

    routines.forEach((r) => {
      stats[r.category] = { totalPossible: 0, completed: 0 };
    });

    const scanDate = new Date();
    scanDate.setDate(scanDate.getDate() - totalDays);
    const endScan = new Date();

    while (scanDate <= endScan) {
      const dStr = formatLocalDateStr(scanDate);
      routines.forEach((r) => {
        if (!stats[r.category]) stats[r.category] = { totalPossible: 0, completed: 0 };
        stats[r.category].totalPossible++;
        if (logs[`${dStr}_${r.id}`]) {
          stats[r.category].completed++;
        }
      });
      scanDate.setDate(scanDate.getDate() + 1);
    }

    return Object.entries(stats).map(([cat, val]) => {
      const pct = val.totalPossible > 0 ? Math.round((val.completed / val.totalPossible) * 100) : 0;
      return { category: cat, pct, completed: val.completed, totalPossible: val.totalPossible };
    });
  }, [routines, logs]);

  if (!loaded) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* ========================================================================= */}
      {/* 1. TOP HEADER & DATA PERSISTENCE STATUS BAR                               */}
      {/* ========================================================================= */}
      <div
        className="tj-card"
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "16px",
          padding: "18px 20px",
          background: "#0c0c11",
          border: "1px solid #1a1a24",
          borderRadius: "14px",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "24px" }}>⚡</span>
            <h2 className="tj-display" style={{ fontSize: "20px", margin: 0, fontWeight: 700, color: "#fff" }}>
              Habit & Routine Tracker
            </h2>
            <span
              style={{
                fontSize: "12px",
                padding: "3px 10px",
                borderRadius: "20px",
                background: todayPercentage === 100 ? "rgba(16, 185, 129, 0.2)" : "rgba(99, 102, 241, 0.15)",
                color: todayPercentage === 100 ? "#10b981" : "#818cf8",
                fontWeight: 700,
                border: `1px solid ${todayPercentage === 100 ? "rgba(16, 185, 129, 0.3)" : "rgba(99, 102, 241, 0.3)"}`,
              }}
            >
              {todayPercentage}% Done ({completedTodayCount}/{totalRoutines}) on{" "}
              {selectedDate === formatLocalDateStr() ? "Today" : selectedDate}
            </span>

            {/* Live Data Saved Status Indicator */}
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "11px",
                padding: "3px 9px",
                borderRadius: "12px",
                background: saveFlash ? "rgba(16, 185, 129, 0.25)" : "rgba(255, 255, 255, 0.04)",
                border: `1px solid ${saveFlash ? "#10b981" : "#262635"}`,
                color: saveFlash ? "#10b981" : "#9ca3af",
                transition: "all 0.25s ease",
              }}
            >
              <span
                style={{
                  width: "6px",
                  height: "6px",
                  borderRadius: "50%",
                  background: "#10b981",
                  boxShadow: "0 0 6px #10b981",
                }}
              />
              <span>Saved locally ({lastSavedTime || "Auto-saved"})</span>
            </div>
          </div>

          <p style={{ color: "#9ca3af", fontSize: "12.5px", marginTop: "5px", marginBottom: 0 }}>
            Daily execution discipline saved across 5 years: boxing, workout, study, trading chart review, and mindset.
          </p>

          {manualSaveMsg && (
            <div
              style={{
                marginTop: "6px",
                fontSize: "11.5px",
                color: "#10b981",
                fontWeight: 600,
                animation: "fadeIn 0.2s ease",
              }}
            >
              {manualSaveMsg}
            </div>
          )}
        </div>

        {/* Action Controls: Date Picker, Save Button, Backup Menu, Add Routine */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          {/* Quick Date Picker */}
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <button
              onClick={() => {
                const d = parseLocalDateStr(selectedDate);
                d.setDate(d.getDate() - 1);
                setSelectedDate(formatLocalDateStr(d));
              }}
              title="Previous Day"
              className="tj-btn tj-btn-ghost tj-focus-visible"
              style={{ padding: "5px 8px", fontSize: "12px" }}
            >
              ◀
            </button>

            <input
              type="date"
              className="tj-input"
              style={{ width: "auto", padding: "5px 10px", fontSize: "13px" }}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />

            <button
              onClick={() => {
                const d = parseLocalDateStr(selectedDate);
                d.setDate(d.getDate() + 1);
                setSelectedDate(formatLocalDateStr(d));
              }}
              title="Next Day"
              className="tj-btn tj-btn-ghost tj-focus-visible"
              style={{ padding: "5px 8px", fontSize: "12px" }}
            >
              ▶
            </button>

            {selectedDate !== formatLocalDateStr() && (
              <button
                onClick={() => setSelectedDate(formatLocalDateStr())}
                className="tj-btn tj-btn-ghost tj-focus-visible"
                style={{ padding: "5px 9px", fontSize: "11px", color: "#818cf8" }}
              >
                Today
              </button>
            )}
          </div>

          {/* Explicit Save Button for Peace of Mind */}
          <button
            onClick={handleManualSave}
            title="Explicitly save all habit changes to local storage"
            className="tj-btn tj-btn-ghost tj-focus-visible"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "5px",
              fontSize: "12.5px",
              border: "1px solid #272738",
              background: "#12121a",
            }}
          >
            <span>💾</span> Save
          </button>

          {/* Backup & 5-Year History Options Dropdown */}
          <div style={{ position: "relative" }}>
            <button
              onClick={() => setShowBackupMenu(!showBackupMenu)}
              className="tj-btn tj-btn-ghost tj-focus-visible"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "5px",
                fontSize: "12.5px",
                border: "1px solid #272738",
              }}
            >
              <span>⚙️</span> Storage & 5Y Data ▾
            </button>

            {showBackupMenu && (
              <div
                style={{
                  position: "absolute",
                  right: 0,
                  top: "calc(100% + 6px)",
                  background: "#161622",
                  border: "1px solid #2b2b3d",
                  borderRadius: "10px",
                  padding: "8px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                  zIndex: 50,
                  minWidth: "220px",
                  boxShadow: "0 10px 30px rgba(0,0,0,0.6)",
                }}
              >
                <button
                  onClick={handleExportBackup}
                  className="tj-focus-visible"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "7px 10px",
                    fontSize: "12px",
                    color: "#e5e7eb",
                    background: "none",
                    border: "none",
                    borderRadius: "6px",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#202030")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
                >
                  <span>📥</span> Export 5Y Habits JSON
                </button>

                <label
                  className="tj-focus-visible"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "7px 10px",
                    fontSize: "12px",
                    color: "#e5e7eb",
                    background: "none",
                    borderRadius: "6px",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#202030")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
                >
                  <span>📤</span> Import Habits JSON
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json"
                    style={{ display: "none" }}
                    onChange={handleImportFile}
                  />
                </label>

                <div style={{ height: "1px", background: "#262635", margin: "4px 0" }} />

                <button
                  onClick={() => setShowSeedConfirmModal(true)}
                  className="tj-focus-visible"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "7px 10px",
                    fontSize: "12px",
                    color: "#818cf8",
                    background: "none",
                    border: "none",
                    borderRadius: "6px",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#202030")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
                >
                  <span>⚡</span> Quick-Seed 5-Year History
                </button>

                <button
                  onClick={() => setShowClearConfirmModal(true)}
                  className="tj-focus-visible"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "7px 10px",
                    fontSize: "12px",
                    color: "#f87171",
                    background: "none",
                    border: "none",
                    borderRadius: "6px",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#202030")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
                >
                  <span>🗑️</span> Clear All Logged Data
                </button>
              </div>
            )}
          </div>

          <button
            className="tj-btn tj-btn-primary tj-focus-visible"
            onClick={() => setShowAddModal(true)}
            style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px" }}
          >
            <span>＋</span> Add Habit
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. 5-YEAR MACRO DISCIPLINE SUMMARY CARDS                                  */}
      {/* ========================================================================= */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px" }}>
        <div className="tj-card" style={{ padding: "12px 14px", background: "#0e0e13", border: "1px solid #1a1a24" }}>
          <span style={{ fontSize: "11px", color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            5-Year Avg Discipline
          </span>
          <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginTop: "4px" }}>
            <span className="tj-mono" style={{ fontSize: "22px", fontWeight: 700, color: "#818cf8" }}>
              {macro5YearStats.overallAvg}%
            </span>
            <span style={{ fontSize: "11.5px", color: "#6b7280" }}>across 1,826 days</span>
          </div>
        </div>

        <div className="tj-card" style={{ padding: "12px 14px", background: "#0e0e13", border: "1px solid #1a1a24" }}>
          <span style={{ fontSize: "11px", color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            5-Year 100% Perfect Days
          </span>
          <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginTop: "4px" }}>
            <span className="tj-mono" style={{ fontSize: "22px", fontWeight: 700, color: "#10b981" }}>
              {macro5YearStats.perfectDays}
            </span>
            <span style={{ fontSize: "11.5px", color: "#6b7280" }}>all habits checked</span>
          </div>
        </div>

        <div className="tj-card" style={{ padding: "12px 14px", background: "#0e0e13", border: "1px solid #1a1a24" }}>
          <span style={{ fontSize: "11px", color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Total Habits Completed
          </span>
          <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginTop: "4px" }}>
            <span className="tj-mono" style={{ fontSize: "22px", fontWeight: 700, color: "#e5e7eb" }}>
              {macro5YearStats.totalChecks.toLocaleString()}
            </span>
            <span style={{ fontSize: "11.5px", color: "#6b7280" }}>ticks executed</span>
          </div>
        </div>

        <div className="tj-card" style={{ padding: "12px 14px", background: "#0e0e13", border: "1px solid #1a1a24" }}>
          <span style={{ fontSize: "11px", color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Best 5-Year Streak
          </span>
          <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginTop: "4px" }}>
            <span className="tj-mono" style={{ fontSize: "22px", fontWeight: 700, color: "#f59e0b" }}>
              {macro5YearStats.overallBestStreak}
            </span>
            <span style={{ fontSize: "11.5px", color: "#6b7280" }}>consecutive days</span>
          </div>
        </div>

        <div className="tj-card" style={{ padding: "12px 14px", background: "#0e0e13", border: "1px solid #1a1a24" }}>
          <span style={{ fontSize: "11px", color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Peak Consistency Year
          </span>
          <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginTop: "4px" }}>
            <span className="tj-mono" style={{ fontSize: "20px", fontWeight: 700, color: "#38bdf8" }}>
              {macro5YearStats.bestYear}
            </span>
            <span style={{ fontSize: "11.5px", color: "#6b7280" }}>({macro5YearStats.bestYearAvg}% avg)</span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. PAST 7 DAYS STRIP & QUICK ACTIONS                                      */}
      {/* ========================================================================= */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: "8px", overflowX: "auto", paddingBottom: "2px", flex: 1 }}>
          {past7Days.map((dStr) => {
            const isSelected = dStr === selectedDate;
            const isToday = dStr === formatLocalDateStr();
            const dayCount = routines.filter((r) => !!logs[`${dStr}_${r.id}`]).length;
            const dayPct = routines.length > 0 ? Math.round((dayCount / routines.length) * 100) : 0;
            const dObj = parseLocalDateStr(dStr);

            return (
              <button
                key={dStr}
                onClick={() => setSelectedDate(dStr)}
                className="tj-focus-visible"
                style={{
                  flex: "1 0 95px",
                  padding: "9px 10px",
                  borderRadius: "10px",
                  border: isSelected ? "1.5px solid #6366f1" : "1px solid #1f2937",
                  background: isSelected ? "rgba(99, 102, 241, 0.15)" : "#111114",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "3px",
                  transition: "all 0.15s ease",
                }}
              >
                <span
                  style={{
                    fontSize: "11px",
                    textTransform: "uppercase",
                    fontWeight: 600,
                    color: isSelected ? "#818cf8" : "#9ca3af",
                  }}
                >
                  {isToday ? "Today" : dObj.toLocaleDateString(undefined, { weekday: "short" })}
                </span>
                <span className="tj-mono" style={{ fontSize: "12.5px", fontWeight: 700, color: isSelected ? "#fff" : "#e5e7eb" }}>
                  {dObj.toLocaleDateString(undefined, { month: "numeric", day: "numeric" })}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: "4px", marginTop: "2px" }}>
                  <div
                    style={{
                      width: "6px",
                      height: "6px",
                      borderRadius: "50%",
                      background: dayPct >= 80 ? "#10b981" : dayPct >= 40 ? "#f59e0b" : dayPct > 0 ? "#6366f1" : "#374151",
                    }}
                  />
                  <span style={{ fontSize: "10px", color: "#9ca3af" }}>
                    {dayCount}/{totalRoutines}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Date bulk actions */}
        <div style={{ display: "flex", gap: "6px" }}>
          <button
            onClick={handleMarkAllDone}
            className="tj-btn tj-btn-ghost tj-focus-visible"
            style={{ fontSize: "11.5px", padding: "6px 10px", color: "#10b981" }}
            title="Mark all habits done for selected date"
          >
            ✓ Mark All
          </button>
          <button
            onClick={handleClearCurrentDate}
            className="tj-btn tj-btn-ghost tj-focus-visible"
            style={{ fontSize: "11.5px", padding: "6px 10px", color: "#9ca3af" }}
            title="Clear checkmarks for selected date"
          >
            Clear Date
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. ROUTINE CARDS GRID                                                     */}
      {/* ========================================================================= */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "14px" }}>
        {routines.map((r) => {
          const isChecked = !!logs[`${selectedDate}_${r.id}`];
          const catStyle = CATEGORY_COLORS[r.category] || CATEGORY_COLORS.other;
          const streakInfo = routineStreaks[r.id] || { current: 0, best: 0 };

          return (
            <div
              key={r.id}
              className="tj-card"
              onClick={() => toggleRoutine(r.id)}
              style={{
                cursor: "pointer",
                border: isChecked ? `1.5px solid ${catStyle.border}` : "1px solid #1f2937",
                background: isChecked ? catStyle.bg : "#111114",
                transition: "all 0.15s ease",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: "12px",
                position: "relative",
                overflow: "hidden",
                borderRadius: "12px",
                padding: "16px",
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  {/* Big Clickable Checkbox */}
                  <div
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "8px",
                      border: isChecked ? `2px solid ${catStyle.border}` : "2px solid #374151",
                      background: isChecked ? catStyle.border : "#16161a",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#fff",
                      fontSize: "17px",
                      fontWeight: 800,
                      flexShrink: 0,
                      transition: "transform 0.1s ease",
                    }}
                  >
                    {isChecked ? "✓" : ""}
                  </div>

                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ fontSize: "19px" }}>{r.iconName}</span>
                      <h4 style={{ margin: 0, fontSize: "15px", fontWeight: 600, color: isChecked ? "#fff" : "#e5e7eb" }}>
                        {r.title}
                      </h4>
                    </div>
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 600,
                        color: catStyle.text,
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                      }}
                    >
                      {r.category}
                    </span>
                  </div>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setRoutineToDelete(r);
                  }}
                  title="Remove Routine"
                  style={{
                    background: "none",
                    border: "none",
                    color: "#6b7280",
                    cursor: "pointer",
                    fontSize: "14px",
                    padding: "4px",
                  }}
                >
                  ✕
                </button>
              </div>

              {/* Card Footer: Streak & Target */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingTop: "10px",
                  borderTop: "1px solid rgba(255,255,255,0.06)",
                  fontSize: "12px",
                  color: "#9ca3af",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span>🔥 Streak:</span>
                  <strong className="tj-mono" style={{ color: streakInfo.current > 0 ? "#f59e0b" : "#9ca3af" }}>
                    {streakInfo.current} {streakInfo.current === 1 ? "day" : "days"}
                  </strong>
                  <span style={{ fontSize: "10.5px", color: "#6b7280" }}>(Best: {streakInfo.best}d)</span>
                </div>

                <span className="tj-mono" style={{ fontSize: "11.5px" }}>
                  Target: {r.targetPerWeek || 7}x/wk
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* 5. DEDICATED 5-YEAR HABIT CONSISTENCY & DISCIPLINE GRAPH                  */}
      {/* ========================================================================= */}
      <div
        className="tj-card"
        style={{
          background: "#0e0e13",
          border: "1px solid #20202d",
          borderRadius: "14px",
          padding: "20px 22px",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        {/* Graph Header: Title, Time Range Selector, View Mode Selector */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "14px",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "20px" }}>📈</span>
              <h3 className="tj-display" style={{ fontSize: "17px", margin: 0, fontWeight: 700, color: "#fff" }}>
                Habit Consistency & Discipline Graph (Last 5 Years)
              </h3>
              {graphRange === "5Y" && (
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    padding: "2px 8px",
                    borderRadius: "4px",
                    background: "rgba(99, 102, 241, 0.2)",
                    color: "#818cf8",
                    border: "1px solid rgba(99, 102, 241, 0.35)",
                  }}
                >
                  FULL 5-YEAR VIEW
                </span>
              )}
            </div>
            <p style={{ margin: "3px 0 0", fontSize: "12px", color: "#9ca3af" }}>
              {viewMode === "trend"
                ? `Tracking discipline trajectory across ${graphRange === "5Y" ? "60 months (2021 - 2026)" : graphRange}. Hover points to inspect or click to jump.`
                : viewMode === "heatmap"
                ? "5-Year Calendar Discipline Matrix: daily completion density across every year."
                : "5-Year Breakdown by Habit Category."}
            </p>
          </div>

          {/* Right Controls: View Mode & Time Ranges */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            {/* View Mode Toggle */}
            <div
              style={{
                display: "flex",
                background: "#07070a",
                padding: "2px",
                borderRadius: "6px",
                border: "1px solid #1f2937",
              }}
            >
              <button
                onClick={() => setViewMode("trend")}
                className="tj-focus-visible"
                style={{
                  fontSize: "11.5px",
                  padding: "4px 9px",
                  borderRadius: "4px",
                  border: "none",
                  cursor: "pointer",
                  fontWeight: 600,
                  background: viewMode === "trend" ? "#4f46e5" : "transparent",
                  color: viewMode === "trend" ? "#fff" : "#9ca3af",
                  transition: "all 0.15s ease",
                }}
              >
                📈 Trend Graph
              </button>
              <button
                onClick={() => setViewMode("heatmap")}
                className="tj-focus-visible"
                style={{
                  fontSize: "11.5px",
                  padding: "4px 9px",
                  borderRadius: "4px",
                  border: "none",
                  cursor: "pointer",
                  fontWeight: 600,
                  background: viewMode === "heatmap" ? "#4f46e5" : "transparent",
                  color: viewMode === "heatmap" ? "#fff" : "#9ca3af",
                  transition: "all 0.15s ease",
                }}
              >
                🗓️ 5Y Matrix
              </button>
              <button
                onClick={() => setViewMode("breakdown")}
                className="tj-focus-visible"
                style={{
                  fontSize: "11.5px",
                  padding: "4px 9px",
                  borderRadius: "4px",
                  border: "none",
                  cursor: "pointer",
                  fontWeight: 600,
                  background: viewMode === "breakdown" ? "#4f46e5" : "transparent",
                  color: viewMode === "breakdown" ? "#fff" : "#9ca3af",
                  transition: "all 0.15s ease",
                }}
              >
                📊 Categories
              </button>
            </div>

            {/* Time Window Selectors: 7D, 14D, 30D, 90D, 1Y, 3Y, 5Y */}
            <div
              style={{
                display: "flex",
                background: "#07070a",
                padding: "2px",
                borderRadius: "6px",
                border: "1px solid #1f2937",
                flexWrap: "wrap",
              }}
            >
              {(["7D", "14D", "30D", "90D", "180D", "1Y", "3Y", "5Y"] as GraphRangeType[]).map((range) => (
                <button
                  key={range}
                  onClick={() => setGraphRange(range)}
                  className="tj-focus-visible"
                  style={{
                    fontSize: "11px",
                    padding: "3px 8px",
                    borderRadius: "4px",
                    border: "none",
                    cursor: "pointer",
                    fontWeight: range === "5Y" ? 700 : 600,
                    background:
                      graphRange === range
                        ? range === "5Y"
                          ? "#4f46e5"
                          : "#3730a3"
                        : "transparent",
                    color: graphRange === range ? "#fff" : "#9ca3af",
                    transition: "all 0.15s ease",
                  }}
                >
                  {range}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Quick Year Filters Strip (2026, 2025, 2024, 2023, 2022, 2021) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            borderTop: "1px solid #191924",
            paddingTop: "10px",
            fontSize: "11.5px",
            color: "#9ca3af",
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontWeight: 600, color: "#6b7280" }}>Filter By Year:</span>
          <button
            onClick={() => setGraphRange("5Y")}
            className="tj-focus-visible"
            style={{
              fontSize: "11px",
              padding: "2px 8px",
              borderRadius: "4px",
              border: `1px solid ${graphRange === "5Y" ? "#6366f1" : "#262635"}`,
              background: graphRange === "5Y" ? "rgba(99, 102, 241, 0.2)" : "transparent",
              color: graphRange === "5Y" ? "#818cf8" : "#9ca3af",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            All 5 Years (2021–2026)
          </button>

          {past5YearsList.map((yr) => {
            const yrStr = String(yr) as GraphRangeType;
            const isSelected = graphRange === yrStr;
            return (
              <button
                key={yr}
                onClick={() => setGraphRange(yrStr)}
                className="tj-focus-visible"
                style={{
                  fontSize: "11px",
                  padding: "2px 8px",
                  borderRadius: "4px",
                  border: `1px solid ${isSelected ? "#6366f1" : "#262635"}`,
                  background: isSelected ? "rgba(99, 102, 241, 0.2)" : "transparent",
                  color: isSelected ? "#818cf8" : "#9ca3af",
                  cursor: "pointer",
                }}
              >
                {yr} {yr === 2026 ? "(YTD)" : ""}
              </button>
            );
          })}

          <div style={{ marginLeft: "auto", display: "flex", gap: "8px" }}>
            <span style={{ fontSize: "11.5px", color: "#818cf8", fontWeight: 600 }}>
              Window Avg: {activeAvgCompletionPct}%
            </span>
            <span style={{ fontSize: "11.5px", color: "#10b981", fontWeight: 600 }}>
              ⭐ 100% Days: {activePerfectDaysCount}
            </span>
          </div>
        </div>

        {/* =================================================================== */}
        {/* VIEW 1: HIGH PRECISION SVG TREND GRAPH WITH 5-YEAR SCALING          */}
        {/* =================================================================== */}
        {viewMode === "trend" && (
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "240px",
              background: "#07070b",
              borderRadius: "10px",
              border: "1px solid #1a1a24",
              padding: "12px 10px 8px 10px",
              boxSizing: "border-box",
            }}
            onMouseLeave={() => setHoveredDataPoint(null)}
          >
            {(() => {
              const svgWidth = 840;
              const svgHeight = 200;
              const paddingLeft = 46;
              const paddingRight = 24;
              const paddingTop = 22;
              const paddingBottom = 34;

              const chartWidth = svgWidth - paddingLeft - paddingRight;
              const chartHeight = svgHeight - paddingTop - paddingBottom;
              const pointsCount = graphPoints.length;

              const getX = (index: number) => {
                if (pointsCount <= 1) return paddingLeft + chartWidth / 2;
                return paddingLeft + (index / (pointsCount - 1)) * chartWidth;
              };

              const getY = (pct: number) => {
                const clamped = Math.max(0, Math.min(100, pct));
                return paddingTop + chartHeight - (clamped / 100) * chartHeight;
              };

              const pointCoordinates = graphPoints.map((d, i) => ({
                x: getX(i),
                y: getY(d.pct),
                data: d,
              }));

              const linePath = pointCoordinates.reduce((acc, pt, i) => {
                return i === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`;
              }, "");

              const areaPath =
                pointCoordinates.length > 0
                  ? `${linePath} L ${pointCoordinates[pointCoordinates.length - 1].x} ${
                      paddingTop + chartHeight
                    } L ${pointCoordinates[0].x} ${paddingTop + chartHeight} Z`
                  : "";

              const avgY = getY(activeAvgCompletionPct);

              return (
                <svg
                  viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                  style={{ width: "100%", height: "100%", overflow: "visible" }}
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="habitAreaGrad5Y" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity="0.45" />
                      <stop offset="50%" stopColor="#6366f1" stopOpacity="0.15" />
                      <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
                    </linearGradient>

                    <linearGradient id="habitLineGrad5Y" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#818cf8" />
                      <stop offset="50%" stopColor="#6366f1" />
                      <stop offset="100%" stopColor="#10b981" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal Benchmark Lines (0%, 25%, 50%, 75%, 100%) */}
                  {[0, 25, 50, 75, 100].map((gridPct) => {
                    const y = getY(gridPct);
                    return (
                      <g key={gridPct}>
                        <line
                          x1={paddingLeft}
                          y1={y}
                          x2={svgWidth - paddingRight}
                          y2={y}
                          stroke="#1f2937"
                          strokeDasharray={gridPct === 0 || gridPct === 100 ? "none" : "3,3"}
                          strokeWidth={gridPct === 0 || gridPct === 100 ? "1" : "0.75"}
                        />
                        <text
                          x={paddingLeft - 8}
                          y={y + 3.5}
                          fill="#6b7280"
                          fontSize="9.5"
                          fontFamily="monospace"
                          textAnchor="end"
                        >
                          {gridPct}%
                        </text>
                      </g>
                    );
                  })}

                  {/* Vertical Year Boundary Lines & Date Axis */}
                  {pointCoordinates.map((pt, i) => {
                    // Decide if this column gets a label
                    let showLabel = false;
                    let labelText = pt.data.displayLabel;

                    if (graphRange === "5Y" || graphRange === "3Y") {
                      // Show year turn label or every 6-12 months
                      if (pt.data.isYearBoundary || i === 0 || i === pointsCount - 1) {
                        showLabel = true;
                        labelText = pt.data.subLabel || pt.data.displayLabel;
                      }
                    } else if (pointsCount <= 14) {
                      showLabel = true;
                    } else {
                      showLabel = i % Math.ceil(pointsCount / 10) === 0 || i === pointsCount - 1;
                    }

                    const isBoundary = pt.data.isYearBoundary;

                    return (
                      <g key={pt.data.key}>
                        <line
                          x1={pt.x}
                          y1={paddingTop}
                          x2={pt.x}
                          y2={paddingTop + chartHeight}
                          stroke={isBoundary ? "rgba(99, 102, 241, 0.45)" : "#161620"}
                          strokeWidth={isBoundary ? "1.5" : "0.5"}
                          strokeDasharray={isBoundary ? "none" : "2,2"}
                        />
                        {showLabel && (
                          <text
                            x={pt.x}
                            y={paddingTop + chartHeight + 16}
                            fill={isBoundary ? "#818cf8" : "#9ca3af"}
                            fontSize={isBoundary ? "10" : "9"}
                            fontWeight={isBoundary ? "700" : "500"}
                            fontFamily="monospace"
                            textAnchor="middle"
                          >
                            {labelText}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Average Benchmark Line */}
                  {graphPoints.length > 0 && (
                    <g>
                      <line
                        x1={paddingLeft}
                        y1={avgY}
                        x2={svgWidth - paddingRight}
                        y2={avgY}
                        stroke="#818cf8"
                        strokeWidth="1"
                        strokeDasharray="4,4"
                        opacity="0.6"
                      />
                      <text
                        x={svgWidth - paddingRight + 4}
                        y={avgY + 3}
                        fill="#818cf8"
                        fontSize="8.5"
                        fontFamily="monospace"
                      >
                        Avg {activeAvgCompletionPct}%
                      </text>
                    </g>
                  )}

                  {/* Area Fill */}
                  <path d={areaPath} fill="url(#habitAreaGrad5Y)" />

                  {/* Trend Line */}
                  <path
                    d={linePath}
                    fill="none"
                    stroke="url(#habitLineGrad5Y)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Interactive Points */}
                  {pointCoordinates.map((pt) => {
                    const isHovered = hoveredDataPoint?.point.key === pt.data.key;
                    const isPerfect = pt.data.pct === 100;
                    const dotRadius = isHovered ? 6 : pointsCount > 50 ? 2.5 : isPerfect ? 4 : 3;

                    return (
                      <g
                        key={pt.data.key}
                        style={{ cursor: "pointer" }}
                        onClick={() => {
                          if (pt.data.dateSample) {
                            setSelectedDate(pt.data.dateSample);
                          }
                        }}
                        onMouseEnter={() => {
                          setHoveredDataPoint({
                            point: pt.data,
                            x: pt.x,
                            y: pt.y,
                          });
                        }}
                      >
                        {/* Larger hit zone for easy hovering */}
                        <circle cx={pt.x} cy={pt.y} r={pointsCount > 50 ? 8 : 12} fill="transparent" />

                        {/* Visible circle */}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={dotRadius}
                          fill={isPerfect ? "#10b981" : isHovered ? "#fff" : "#6366f1"}
                          stroke={isHovered ? "#4f46e5" : "#0c0c11"}
                          strokeWidth={isHovered ? 2.5 : 1.2}
                        />
                      </g>
                    );
                  })}
                </svg>
              );
            })()}

            {/* Hover Tooltip */}
            {hoveredDataPoint && (
              <div
                style={{
                  position: "absolute",
                  left: `${(hoveredDataPoint.x / 840) * 100}%`,
                  top: `${Math.max(10, (hoveredDataPoint.y / 200) * 100 - 32)}%`,
                  transform: "translate(-50%, -100%)",
                  background: "#161622",
                  border: "1px solid #374151",
                  borderRadius: "8px",
                  padding: "8px 12px",
                  color: "#fff",
                  fontSize: "12px",
                  pointerEvents: "none",
                  zIndex: 20,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.65)",
                  minWidth: "170px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "8px",
                    borderBottom: "1px solid #262635",
                    paddingBottom: "4px",
                    marginBottom: "4px",
                  }}
                >
                  <span style={{ fontWeight: 700 }}>
                    {hoveredDataPoint.point.displayLabel} {hoveredDataPoint.point.subLabel || ""}
                  </span>
                  <span
                    className="tj-mono"
                    style={{
                      color: hoveredDataPoint.point.pct === 100 ? "#10b981" : "#818cf8",
                      fontWeight: 700,
                    }}
                  >
                    {hoveredDataPoint.point.pct}%
                  </span>
                </div>

                <div style={{ fontSize: "11px", color: "#9ca3af", marginBottom: "4px" }}>
                  {hoveredDataPoint.point.daysInBucket > 1
                    ? `${hoveredDataPoint.point.perfectDaysCount} perfect 100% days (${hoveredDataPoint.point.daysInBucket} days tracked)`
                    : `${hoveredDataPoint.point.completedCount} of ${hoveredDataPoint.point.totalPossible} habits completed`}
                </div>

                {hoveredDataPoint.point.items.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "10.5px", color: "#e5e7eb" }}>
                    {hoveredDataPoint.point.items.slice(0, 3).map((item, idx) => (
                      <div key={idx} style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        ✓ {item}
                      </div>
                    ))}
                  </div>
                )}
                <div style={{ fontSize: "9.5px", color: "#6366f1", marginTop: "4px" }}>
                  Click point to jump to this date
                </div>
              </div>
            )}
          </div>
        )}

        {/* =================================================================== */}
        {/* VIEW 2: 5-YEAR CALENDAR DISCIPLINE MATRIX / HEATMAP                 */}
        {/* =================================================================== */}
        {viewMode === "heatmap" && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              background: "#07070b",
              borderRadius: "10px",
              border: "1px solid #1a1a24",
              padding: "16px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <span style={{ fontSize: "12px", color: "#9ca3af" }}>
                Annual discipline density. Click any square to load and edit that day's habits.
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "10.5px", color: "#6b7280" }}>
                <span>Less</span>
                <span style={{ width: "10px", height: "10px", borderRadius: "2px", background: "#161622" }} />
                <span style={{ width: "10px", height: "10px", borderRadius: "2px", background: "rgba(99, 102, 241, 0.3)" }} />
                <span style={{ width: "10px", height: "10px", borderRadius: "2px", background: "rgba(99, 102, 241, 0.7)" }} />
                <span style={{ width: "10px", height: "10px", borderRadius: "2px", background: "#10b981" }} />
                <span>100% Perfect</span>
              </div>
            </div>

            {past5YearsList.map((yr) => {
              // Calculate days in year
              const todayObj = new Date();
              const isCurrentYear = yr === todayObj.getFullYear();
              const months = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

              return (
                <div
                  key={yr}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    borderBottom: "1px solid #14141e",
                    paddingBottom: "10px",
                  }}
                >
                  <div style={{ width: "65px", flexShrink: 0 }}>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#fff" }}>{yr}</div>
                    <div style={{ fontSize: "10px", color: "#6b7280" }}>{isCurrentYear ? "YTD" : "Full Year"}</div>
                  </div>

                  {/* 12 Months block strip */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(12, 1fr)",
                      gap: "6px",
                      flex: 1,
                    }}
                  >
                    {months.map((mIdx) => {
                      const mDate = new Date(yr, mIdx, 1);
                      if (mDate > todayObj) {
                        return (
                          <div
                            key={mIdx}
                            style={{
                              padding: "6px",
                              borderRadius: "4px",
                              background: "rgba(255, 255, 255, 0.02)",
                              border: "1px dashed #1a1a24",
                              textAlign: "center",
                            }}
                          >
                            <span style={{ fontSize: "9.5px", color: "#374151" }}>
                              {mDate.toLocaleDateString(undefined, { month: "short" })}
                            </span>
                          </div>
                        );
                      }

                      const daysInMonth = new Date(yr, mIdx + 1, 0).getDate();
                      let monthCompleted = 0;
                      let monthPossible = 0;
                      let perfectDays = 0;

                      for (let d = 1; d <= daysInMonth; d++) {
                        const cur = new Date(yr, mIdx, d);
                        if (cur > todayObj) break;
                        const dStr = formatLocalDateStr(cur);
                        let dayCount = 0;
                        routines.forEach((r) => {
                          if (logs[`${dStr}_${r.id}`]) {
                            dayCount++;
                            monthCompleted++;
                          }
                        });
                        monthPossible += routines.length;
                        if (dayCount === routines.length && routines.length > 0) perfectDays++;
                      }

                      const monthPct = monthPossible > 0 ? Math.round((monthCompleted / monthPossible) * 100) : 0;
                      const monthSampleDate = formatLocalDateStr(new Date(yr, mIdx, 15));

                      return (
                        <div
                          key={mIdx}
                          onClick={() => setSelectedDate(monthSampleDate)}
                          title={`${mDate.toLocaleDateString(undefined, { month: "long" })} ${yr}: ${monthPct}% discipline (${perfectDays} perfect days)`}
                          style={{
                            padding: "6px 4px",
                            borderRadius: "6px",
                            background:
                              monthPct >= 80
                                ? "rgba(16, 185, 129, 0.25)"
                                : monthPct >= 50
                                ? "rgba(99, 102, 241, 0.25)"
                                : monthPct > 0
                                ? "rgba(99, 102, 241, 0.1)"
                                : "#121218",
                            border: `1px solid ${
                              monthPct >= 80
                                ? "rgba(16, 185, 129, 0.4)"
                                : monthPct >= 50
                                ? "rgba(99, 102, 241, 0.4)"
                                : "#1e1e28"
                            }`,
                            cursor: "pointer",
                            textAlign: "center",
                            transition: "transform 0.1s ease",
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.05)")}
                          onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
                        >
                          <div style={{ fontSize: "10px", fontWeight: 600, color: "#d1d5db" }}>
                            {mDate.toLocaleDateString(undefined, { month: "short" })}
                          </div>
                          <div
                            className="tj-mono"
                            style={{
                              fontSize: "10.5px",
                              fontWeight: 700,
                              color: monthPct >= 80 ? "#10b981" : monthPct >= 50 ? "#818cf8" : "#9ca3af",
                            }}
                          >
                            {monthPct}%
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* =================================================================== */}
        {/* VIEW 3: 5-YEAR CATEGORY BREAKDOWN                                   */}
        {/* =================================================================== */}
        {viewMode === "breakdown" && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "12px",
              background: "#07070b",
              borderRadius: "10px",
              border: "1px solid #1a1a24",
              padding: "16px",
            }}
          >
            {category5YearBreakdown.map((cat) => {
              const style = CATEGORY_COLORS[cat.category] || CATEGORY_COLORS.other;
              return (
                <div
                  key={cat.category}
                  style={{
                    background: "#101017",
                    border: `1px solid ${style.border}`,
                    borderRadius: "8px",
                    padding: "14px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "12px", fontWeight: 700, textTransform: "uppercase", color: style.text }}>
                      {cat.category}
                    </span>
                    <span className="tj-mono" style={{ fontSize: "16px", fontWeight: 700, color: "#fff" }}>
                      {cat.pct}%
                    </span>
                  </div>

                  <div style={{ width: "100%", height: "6px", background: "#1c1c28", borderRadius: "3px", overflow: "hidden" }}>
                    <div
                      style={{
                        width: `${cat.pct}%`,
                        height: "100%",
                        background: style.border,
                        borderRadius: "3px",
                      }}
                    />
                  </div>

                  <span style={{ fontSize: "11px", color: "#6b7280" }}>
                    {cat.completed.toLocaleString()} ticks executed across 5 years
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Graph Bottom Legend & Interactive Guide */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "11px",
            color: "#6b7280",
            flexWrap: "wrap",
            gap: "8px",
            borderTop: "1px solid #14141e",
            paddingTop: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#6366f1", display: "inline-block" }} />
              <span>Discipline Trend</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981", display: "inline-block" }} />
              <span>100% Perfect Day</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <span style={{ width: "12px", height: "1px", background: "#818cf8", borderTop: "1px dashed #818cf8", display: "inline-block" }} />
              <span>Window Average Line</span>
            </div>
          </div>

          <span>Tip: Hover over points to view completed items, or click a point to focus that date.</span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 6. MODALS                                                                 */}
      {/* ========================================================================= */}

      {/* Add Custom Routine Modal */}
      {showAddModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.75)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            padding: "16px",
          }}
        >
          <div
            className="tj-card"
            style={{
              width: "100%",
              maxWidth: "460px",
              background: "#121218",
              border: "1px solid #262635",
              borderRadius: "14px",
              padding: "24px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 className="tj-display" style={{ margin: 0, fontSize: "17px", fontWeight: 700 }}>
                Add New Habit / Routine
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                style={{ background: "none", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: "16px" }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddRoutine} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ fontSize: "12px", color: "#9ca3af", display: "block", marginBottom: "6px" }}>
                  Habit Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Muay Thai Sparring, Cold Shower, 30m Reading"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="tj-input"
                  required
                  autoFocus
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ fontSize: "12px", color: "#9ca3af", display: "block", marginBottom: "6px" }}>
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as Routine["category"])}
                    className="tj-input"
                  >
                    <option value="workout">Workout & Boxing</option>
                    <option value="study">Study & Focus</option>
                    <option value="trading">Trading Review</option>
                    <option value="mindset">Mindset & Zen</option>
                    <option value="health">Health & Sleep</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: "12px", color: "#9ca3af", display: "block", marginBottom: "6px" }}>
                    Icon Emoji
                  </label>
                  <input
                    type="text"
                    value={newIcon}
                    onChange={(e) => setNewIcon(e.target.value)}
                    className="tj-input"
                    maxLength={3}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: "12px", color: "#9ca3af", display: "block", marginBottom: "6px" }}>
                  Target Days Per Week
                </label>
                <input
                  type="number"
                  min="1"
                  max="7"
                  value={newTarget}
                  onChange={(e) => setNewTarget(e.target.value)}
                  className="tj-input"
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "10px" }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="tj-btn tj-btn-ghost tj-focus-visible"
                >
                  Cancel
                </button>
                <button type="submit" className="tj-btn tj-btn-primary tj-focus-visible">
                  Create Habit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Seed 5-Year History Modal */}
      {showSeedConfirmModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.8)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            padding: "16px",
          }}
        >
          <div
            className="tj-card"
            style={{
              width: "100%",
              maxWidth: "420px",
              background: "#121218",
              border: "1px solid #262635",
              borderRadius: "14px",
              padding: "22px",
            }}
          >
            <h3 className="tj-display" style={{ margin: "0 0 10px 0", fontSize: "17px", fontWeight: 700 }}>
              Generate 5-Year Realistic History?
            </h3>
            <p style={{ fontSize: "13px", color: "#9ca3af", lineHeight: 1.5, margin: "0 0 18px 0" }}>
              This will populate your habit tracker with authentic 5-year discipline data (2021 to 2026) across your active routines, letting you visualize trends, streaks, and momentum cycles immediately.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <button
                onClick={() => setShowSeedConfirmModal(false)}
                className="tj-btn tj-btn-ghost tj-focus-visible"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmSeedFiveYears}
                className="tj-btn tj-btn-primary tj-focus-visible"
              >
                Yes, Generate 5Y Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Clear Logs Modal */}
      {showClearConfirmModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.8)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            padding: "16px",
          }}
        >
          <div
            className="tj-card"
            style={{
              width: "100%",
              maxWidth: "420px",
              background: "#121218",
              border: "1px solid #262635",
              borderRadius: "14px",
              padding: "22px",
            }}
          >
            <h3 className="tj-display" style={{ margin: "0 0 10px 0", fontSize: "17px", fontWeight: 700, color: "#f87171" }}>
              Clear All Habit History?
            </h3>
            <p style={{ fontSize: "13px", color: "#9ca3af", lineHeight: 1.5, margin: "0 0 18px 0" }}>
              Are you sure you want to clear your logged habit history? Your habit definitions will remain intact.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <button
                onClick={() => setShowClearConfirmModal(false)}
                className="tj-btn tj-btn-ghost tj-focus-visible"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmClearLogs}
                className="tj-btn tj-focus-visible"
                style={{ background: "#dc2626", color: "#fff", border: "1px solid #ef4444" }}
              >
                Clear History
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Routine Modal */}
      <ConfirmDeleteModal
        isOpen={!!routineToDelete}
        title="Delete Routine"
        message={`Are you sure you want to remove "${routineToDelete?.title}" from your daily habits? Your past logged data for other routines will be preserved.`}
        confirmText="Delete Routine"
        onConfirm={confirmDeleteRoutine}
        onCancel={() => setRoutineToDelete(null)}
      />
    </div>
  );
};
