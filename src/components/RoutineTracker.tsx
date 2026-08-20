import React, { useState, useEffect, useMemo } from "react";
import { Routine } from "../types";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";

const ROUTINES_KEY = "tj_routines_v1";
const ROUTINE_LOGS_KEY = "tj_routine_logs_v1";

const DEFAULT_ROUTINES: Routine[] = [
  { id: "r_boxing", title: "Boxing & Martial Arts", category: "workout", iconName: "🥊", targetPerWeek: 5, createdAt: "2026-01-01" },
  { id: "r_gym", title: "Gym & Strength Training", category: "workout", iconName: "🏋️", targetPerWeek: 5, createdAt: "2026-01-01" },
  { id: "r_study", title: "Focus Study Session (2h+)", category: "study", iconName: "📚", targetPerWeek: 6, createdAt: "2026-01-01" },
  { id: "r_trading", title: "Chart Review & Backtesting", category: "trading", iconName: "📈", targetPerWeek: 5, createdAt: "2026-01-01" },
  { id: "r_mindset", title: "Mindset & Daily Reflection", category: "mindset", iconName: "🧘", targetPerWeek: 7, createdAt: "2026-01-01" },
  { id: "r_sleep", title: "8 Hours Quality Sleep", category: "health", iconName: "🌙", targetPerWeek: 7, createdAt: "2026-01-01" },
];

export const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  workout: { bg: "rgba(245, 158, 11, 0.12)", text: "#f59e0b", border: "#f59e0b" },
  study: { bg: "rgba(99, 102, 241, 0.12)", text: "#818cf8", border: "#6366f1" },
  trading: { bg: "rgba(16, 185, 129, 0.12)", text: "#10b981", border: "#10b981" },
  mindset: { bg: "rgba(236, 72, 153, 0.12)", text: "#f472b6", border: "#ec4899" },
  health: { bg: "rgba(14, 165, 233, 0.12)", text: "#38bdf8", border: "#0ea5e9" },
  other: { bg: "rgba(156, 163, 175, 0.12)", text: "#9ca3af", border: "#6b7280" },
};

function getTodayStr() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function formatDateDisplay(dateStr: string) {
  const today = getTodayStr();
  if (dateStr === today) return "Today";
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (dateStr === yesterday) return "Yesterday";
  return new Date(dateStr + "T00:00:00").toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function getPastDaysList(count: number): string[] {
  const list: string[] = [];
  const baseDate = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() - i);
    list.push(d.toISOString().slice(0, 10));
  }
  return list;
}

export const RoutineTracker: React.FC = () => {
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [logs, setLogs] = useState<Record<string, boolean>>({}); // key: "date_routineId"
  const [selectedDate, setSelectedDate] = useState<string>(getTodayStr());
  const [loaded, setLoaded] = useState(false);

  // Graph specific controls: Time range & hover tooltip
  const [graphDaysRange, setGraphDaysRange] = useState<number>(14);
  const [hoveredDataPoint, setHoveredDataPoint] = useState<{
    date: string;
    pct: number;
    completed: number;
    total: number;
    x: number;
    y: number;
    items: string[];
  } | null>(null);

  // Modals & form state
  const [showAddModal, setShowAddModal] = useState(false);
  const [routineToDelete, setRoutineToDelete] = useState<Routine | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<Routine["category"]>("workout");
  const [newIcon, setNewIcon] = useState("⚡");
  const [newTarget, setNewTarget] = useState("7");

  // Load data from LocalStorage
  useEffect(() => {
    try {
      const savedR = localStorage.getItem(ROUTINES_KEY);
      if (savedR) {
        setRoutines(JSON.parse(savedR));
      } else {
        setRoutines(DEFAULT_ROUTINES);
      }

      const savedL = localStorage.getItem(ROUTINE_LOGS_KEY);
      if (savedL) {
        setLogs(JSON.parse(savedL));
      }
    } catch (e) {
      console.error("Failed to load routine data", e);
      setRoutines(DEFAULT_ROUTINES);
    }
    setLoaded(true);
  }, []);

  // Save routines
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(ROUTINES_KEY, JSON.stringify(routines));
    } catch (e) {
      console.error("Error saving routines", e);
    }
  }, [routines, loaded]);

  // Save logs
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(ROUTINE_LOGS_KEY, JSON.stringify(logs));
    } catch (e) {
      console.error("Error saving routine logs", e);
    }
  }, [logs, loaded]);

  // Toggle routine for currently selected date
  const toggleRoutine = (routineId: string) => {
    const key = `${selectedDate}_${routineId}`;
    setLogs((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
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
      createdAt: getTodayStr(),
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

  // Date ranges
  const past7Days = useMemo(() => getPastDaysList(7), []);
  const pastGraphDays = useMemo(() => getPastDaysList(graphDaysRange), [graphDaysRange]);
  const past90Days = useMemo(() => getPastDaysList(90), []);

  // Calculate streaks per routine
  const routineStreaks = useMemo(() => {
    const today = getTodayStr();
    const streaks: Record<string, { current: number; best: number }> = {};

    routines.forEach((r) => {
      let current = 0;
      let best = 0;
      let temp = 0;

      let checkDate = new Date();
      let isTodayChecked = !!logs[`${today}_${r.id}`];

      if (!isTodayChecked) {
        checkDate.setDate(checkDate.getDate() - 1);
      }

      while (true) {
        const dStr = checkDate.toISOString().slice(0, 10);
        if (logs[`${dStr}_${r.id}`]) {
          current++;
          checkDate.setDate(checkDate.getDate() - 1);
        } else {
          break;
        }
      }

      past90Days.forEach((d) => {
        if (logs[`${d}_${r.id}`]) {
          temp++;
          if (temp > best) best = temp;
        } else {
          temp = 0;
        }
      });

      streaks[r.id] = { current, best: Math.max(best, current) };
    });

    return streaks;
  }, [routines, logs, past90Days]);

  // Selected date completion calculation
  const completedTodayCount = routines.filter((r) => !!logs[`${selectedDate}_${r.id}`]).length;
  const totalRoutines = routines.length;
  const todayPercentage = totalRoutines > 0 ? Math.round((completedTodayCount / totalRoutines) * 100) : 0;

  // Graph Data points with full details
  const graphData = useMemo(() => {
    return pastGraphDays.map((dStr) => {
      if (routines.length === 0) {
        return { date: dStr, pct: 0, completed: 0, total: 0, items: [] };
      }
      let count = 0;
      const items: string[] = [];
      routines.forEach((r) => {
        if (logs[`${dStr}_${r.id}`]) {
          count++;
          items.push(`${r.iconName} ${r.title}`);
        }
      });
      const pct = Math.round((count / routines.length) * 100);
      return { date: dStr, pct, completed: count, total: routines.length, items };
    });
  }, [pastGraphDays, routines, logs]);

  // Graph statistics
  const avgCompletionPct = useMemo(() => {
    if (graphData.length === 0) return 0;
    return Math.round(graphData.reduce((acc, curr) => acc + curr.pct, 0) / graphData.length);
  }, [graphData]);

  const perfectDaysCount = useMemo(() => {
    return graphData.filter((d) => d.pct === 100).length;
  }, [graphData]);

  if (!loaded) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Top Header Card with Quick Stats & Add Routine */}
      <div
        className="tj-card"
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "16px",
          padding: "18px 20px",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "22px" }}>⚡</span>
            <h2 className="tj-display" style={{ fontSize: "20px", margin: 0, fontWeight: 700 }}>
              Daily Habit & Routine Tracker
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
              {todayPercentage}% Done ({completedTodayCount}/{totalRoutines}) on {formatDateDisplay(selectedDate)}
            </span>
          </div>
          <p style={{ color: "#9ca3af", fontSize: "13px", marginTop: "4px", marginBottom: 0 }}>
            Stay disciplined with boxing, workout, study, trading review, and healthy habits.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          {/* Date Picker */}
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ fontSize: "12px", color: "#9ca3af" }}>Date:</span>
            <input
              type="date"
              className="tj-input"
              style={{ width: "auto", padding: "5px 10px", fontSize: "13px" }}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>

          <button
            className="tj-btn tj-btn-primary tj-focus-visible"
            onClick={() => setShowAddModal(true)}
            style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px" }}
          >
            <span>＋</span> Add Routine
          </button>
        </div>
      </div>

      {/* Past 7 Days Quick Selector Strip */}
      <div style={{ display: "flex", gap: "8px", overflowX: "auto", paddingBottom: "4px" }}>
        {past7Days.map((dStr) => {
          const isSelected = dStr === selectedDate;
          const isToday = dStr === getTodayStr();
          const dayCount = routines.filter((r) => !!logs[`${dStr}_${r.id}`]).length;
          const dayPct = routines.length > 0 ? Math.round((dayCount / routines.length) * 100) : 0;

          return (
            <button
              key={dStr}
              onClick={() => setSelectedDate(dStr)}
              className="tj-focus-visible"
              style={{
                flex: "1 0 100px",
                padding: "10px 12px",
                borderRadius: "10px",
                border: isSelected ? "1.5px solid #6366f1" : "1px solid #1f2937",
                background: isSelected ? "rgba(99, 102, 241, 0.15)" : "#111114",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "4px",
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
                {isToday ? "Today" : new Date(dStr + "T00:00:00").toLocaleDateString(undefined, { weekday: "short" })}
              </span>
              <span className="tj-mono" style={{ fontSize: "13px", fontWeight: 700, color: isSelected ? "#fff" : "#e5e7eb" }}>
                {new Date(dStr + "T00:00:00").toLocaleDateString(undefined, { month: "numeric", day: "numeric" })}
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
                <span style={{ fontSize: "10.5px", color: "#9ca3af" }}>{dayCount}/{totalRoutines}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Routine Cards Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "16px" }}>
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
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  {/* Big Checkbox */}
                  <div
                    style={{
                      width: "30px",
                      height: "30px",
                      borderRadius: "8px",
                      border: isChecked ? `2px solid ${catStyle.border}` : "2px solid #374151",
                      background: isChecked ? catStyle.border : "#16161a",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#fff",
                      fontSize: "16px",
                      fontWeight: 800,
                      flexShrink: 0,
                      transition: "transform 0.1s ease",
                    }}
                  >
                    {isChecked ? "✓" : ""}
                  </div>

                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ fontSize: "18px" }}>{r.iconName}</span>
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
      {/* UPGRADED DAILY HABIT GRAPH & GRID                                         */}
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
          gap: "14px",
        }}
      >
        {/* Graph Header with Time Range Selectors and Stats */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "18px" }}>📈</span>
              <h3 className="tj-display" style={{ fontSize: "16px", margin: 0, fontWeight: 700, color: "#fff" }}>
                Habit Consistency & Discipline Graph
              </h3>
            </div>
            <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#9ca3af" }}>
              Daily completion percentage across all tracked routines with grid benchmarks.
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            {/* Quick KPI badges */}
            <div style={{ display: "flex", gap: "6px" }}>
              <span
                style={{
                  fontSize: "11.5px",
                  padding: "3px 8px",
                  borderRadius: "5px",
                  background: "rgba(99, 102, 241, 0.15)",
                  color: "#818cf8",
                  fontWeight: 600,
                  border: "1px solid rgba(99, 102, 241, 0.25)",
                }}
              >
                Avg: {avgCompletionPct}%
              </span>
              <span
                style={{
                  fontSize: "11.5px",
                  padding: "3px 8px",
                  borderRadius: "5px",
                  background: "rgba(16, 185, 129, 0.15)",
                  color: "#10b981",
                  fontWeight: 600,
                  border: "1px solid rgba(16, 185, 129, 0.25)",
                }}
              >
                ⭐ 100% Days: {perfectDaysCount}
              </span>
            </div>

            {/* Time Window Buttons */}
            <div
              style={{
                display: "flex",
                background: "#07070a",
                padding: "2px",
                borderRadius: "6px",
                border: "1px solid #1f2937",
              }}
            >
              {[7, 14, 30].map((days) => (
                <button
                  key={days}
                  onClick={() => setGraphDaysRange(days)}
                  className="tj-focus-visible"
                  style={{
                    fontSize: "11px",
                    padding: "3px 8px",
                    borderRadius: "4px",
                    border: "none",
                    cursor: "pointer",
                    fontWeight: 600,
                    background: graphDaysRange === days ? "#4f46e5" : "transparent",
                    color: graphDaysRange === days ? "#fff" : "#9ca3af",
                    transition: "all 0.15s ease",
                  }}
                >
                  {days}D
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* High Precision SVG Chart with Interactive Grid */}
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "220px",
            background: "#07070b",
            borderRadius: "10px",
            border: "1px solid #1a1a24",
            padding: "10px 8px 6px 8px",
            boxSizing: "border-box",
          }}
          onMouseLeave={() => setHoveredDataPoint(null)}
        >
          {(() => {
            const svgWidth = 800;
            const svgHeight = 180;
            const paddingLeft = 45;
            const paddingRight = 20;
            const paddingTop = 20;
            const paddingBottom = 30;

            const chartWidth = svgWidth - paddingLeft - paddingRight;
            const chartHeight = svgHeight - paddingTop - paddingBottom;
            const pointsCount = graphData.length;

            const getX = (index: number) => {
              if (pointsCount <= 1) return paddingLeft + chartWidth / 2;
              return paddingLeft + (index / (pointsCount - 1)) * chartWidth;
            };

            const getY = (pct: number) => {
              const clamped = Math.max(0, Math.min(100, pct));
              return paddingTop + chartHeight - (clamped / 100) * chartHeight;
            };

            // Build smooth/linear polyline points
            const pointCoordinates = graphData.map((d, i) => ({
              x: getX(i),
              y: getY(d.pct),
              data: d,
            }));

            const linePath = pointCoordinates.reduce((acc, pt, i) => {
              return i === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`;
            }, "");

            const areaPath = pointCoordinates.length > 0
              ? `${linePath} L ${pointCoordinates[pointCoordinates.length - 1].x} ${paddingTop + chartHeight} L ${pointCoordinates[0].x} ${paddingTop + chartHeight} Z`
              : "";

            // Average line Y coordinate
            const avgY = getY(avgCompletionPct);

            return (
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                style={{ width: "100%", height: "100%", overflow: "visible" }}
                preserveAspectRatio="none"
              >
                <defs>
                  {/* Gradient for area under curve */}
                  <linearGradient id="habitAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity="0.4" />
                    <stop offset="60%" stopColor="#6366f1" stopOpacity="0.12" />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
                  </linearGradient>

                  {/* Gradient for line stroke */}
                  <linearGradient id="habitLineGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#818cf8" />
                    <stop offset="50%" stopColor="#6366f1" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                </defs>

                {/* Horizontal Grid Lines and Labels (0%, 25%, 50%, 75%, 100%) */}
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

                {/* Vertical Day Grid Lines and Date Labels */}
                {pointCoordinates.map((pt, i) => {
                  const isFocusDate = pt.data.date === selectedDate;
                  const isToday = pt.data.date === getTodayStr();
                  const showLabel = pointsCount <= 14 || i % Math.ceil(pointsCount / 10) === 0 || i === pointsCount - 1;

                  return (
                    <g key={pt.data.date}>
                      <line
                        x1={pt.x}
                        y1={paddingTop}
                        x2={pt.x}
                        y2={paddingTop + chartHeight}
                        stroke={isFocusDate ? "rgba(99, 102, 241, 0.4)" : "#171720"}
                        strokeWidth={isFocusDate ? "1.5" : "0.5"}
                        strokeDasharray={isFocusDate ? "none" : "2,2"}
                      />
                      {showLabel && (
                        <text
                          x={pt.x}
                          y={paddingTop + chartHeight + 16}
                          fill={isFocusDate ? "#818cf8" : isToday ? "#fff" : "#6b7280"}
                          fontSize="9"
                          fontWeight={isFocusDate || isToday ? "700" : "500"}
                          fontFamily="monospace"
                          textAnchor="middle"
                        >
                          {new Date(pt.data.date + "T00:00:00").toLocaleDateString(undefined, {
                            month: "numeric",
                            day: "numeric",
                          })}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Benchmark Average Line */}
                {graphData.length > 0 && (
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
                      Avg {avgCompletionPct}%
                    </text>
                  </g>
                )}

                {/* Area Fill Under Line */}
                <path d={areaPath} fill="url(#habitAreaGrad)" />

                {/* Main Trend Line */}
                <path
                  d={linePath}
                  fill="none"
                  stroke="url(#habitLineGrad)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Interactive Data Point Dots */}
                {pointCoordinates.map((pt) => {
                  const isHovered = hoveredDataPoint?.date === pt.data.date;
                  const isSelected = selectedDate === pt.data.date;
                  const isPerfect = pt.data.pct === 100;

                  return (
                    <g
                      key={pt.data.date}
                      style={{ cursor: "pointer" }}
                      onClick={() => setSelectedDate(pt.data.date)}
                      onMouseEnter={() => {
                        setHoveredDataPoint({
                          date: pt.data.date,
                          pct: pt.data.pct,
                          completed: pt.data.completed,
                          total: pt.data.total,
                          x: pt.x,
                          y: pt.y,
                          items: pt.data.items,
                        });
                      }}
                    >
                      {/* Invisible larger hover hit area */}
                      <circle cx={pt.x} cy={pt.y} r="12" fill="transparent" />

                      {/* Visible circle */}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 6 : isSelected ? 5 : isPerfect ? 4.5 : 3.5}
                        fill={isPerfect ? "#10b981" : isHovered ? "#fff" : "#6366f1"}
                        stroke={isHovered || isSelected ? "#4f46e5" : "#0e0e13"}
                        strokeWidth={isHovered || isSelected ? 2.5 : 1.5}
                      />
                    </g>
                  );
                })}
              </svg>
            );
          })()}

          {/* Floating Hover Tooltip */}
          {hoveredDataPoint && (
            <div
              style={{
                position: "absolute",
                left: `${(hoveredDataPoint.x / 800) * 100}%`,
                top: `${Math.max(10, (hoveredDataPoint.y / 180) * 100 - 30)}%`,
                transform: "translate(-50%, -100%)",
                background: "#161622",
                border: "1px solid #374151",
                borderRadius: "8px",
                padding: "8px 12px",
                color: "#fff",
                fontSize: "12px",
                pointerEvents: "none",
                zIndex: 20,
                boxShadow: "0 8px 24px rgba(0,0,0,0.6)",
                minWidth: "160px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", borderBottom: "1px solid #262635", paddingBottom: "4px", marginBottom: "4px" }}>
                <span style={{ fontWeight: 700 }}>{formatDateDisplay(hoveredDataPoint.date)}</span>
                <span className="tj-mono" style={{ color: hoveredDataPoint.pct === 100 ? "#10b981" : "#818cf8", fontWeight: 700 }}>
                  {hoveredDataPoint.pct}%
                </span>
              </div>
              <div style={{ fontSize: "11px", color: "#9ca3af", marginBottom: hoveredDataPoint.items.length ? "4px" : "0" }}>
                {hoveredDataPoint.completed} of {hoveredDataPoint.total} habits completed
              </div>
              {hoveredDataPoint.items.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "10.5px", color: "#e5e7eb" }}>
                  {hoveredDataPoint.items.slice(0, 4).map((item, idx) => (
                    <div key={idx} style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      ✓ {item}
                    </div>
                  ))}
                  {hoveredDataPoint.items.length > 4 && (
                    <div style={{ color: "#6b7280" }}>+{hoveredDataPoint.items.length - 4} more</div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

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
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#6366f1", display: "inline-block" }} />
              <span>Completion % Line</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981", display: "inline-block" }} />
              <span>100% Perfect Day</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <span style={{ width: "12px", height: "1px", background: "#818cf8", borderTop: "1px dashed #818cf8", display: "inline-block" }} />
              <span>Average Level</span>
            </div>
          </div>

          <span>Tip: Hover over points to view completed items, or click a point to focus that date.</span>
        </div>
      </div>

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

      {/* Confirm Delete Routine Modal */}
      <ConfirmDeleteModal
        isOpen={!!routineToDelete}
        title="Delete Routine"
        description={`Are you sure you want to remove "${routineToDelete?.title}" from your daily habits? Your past logged data for other routines will be preserved.`}
        confirmButtonText="Delete Routine"
        onConfirm={confirmDeleteRoutine}
        onCancel={() => setRoutineToDelete(null)}
      />
    </div>
  );
};
