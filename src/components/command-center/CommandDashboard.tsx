import React, { useState, useMemo } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Presentation,
  Lightbulb,
  Plus,
  RefreshCw,
  Target,
  TrendingUp,
  ArrowRight,
  Layers,
} from "lucide-react";
import { CommandCenterData, PlanLevel } from "../../types";
import { CommandThemeTokens, getCategoryColor, getPriorityColor } from "./theme";
import {
  MOTIVATIONAL_QUOTES,
  computeGoalProgress,
  computeLevelProgress,
  computeMonthProgress,
  daysUntil,
  formatLongDate,
  formatShortDate,
  getMonthKey,
  getSynchronizedDeadlines,
  getTodayStr,
} from "../../utils/commandCenterStorage";

export type CommandSection = "dashboard" | "planning" | "calendar" | "ideas" | "reviews";

interface CommandDashboardProps {
  data: CommandCenterData;
  theme: CommandThemeTokens;
  onNavigateSection: (section: CommandSection, planLevel?: PlanLevel) => void;
  onOpenQuickCapture: (tab?: "task" | "goal" | "event" | "idea") => void;
  onToggleTask: (taskId: string) => void;
}

const LEVEL_LABELS: Record<PlanLevel, string> = {
  year: "One Year",
  six_month: "Six Month",
  month: "Monthly",
  week: "Weekly",
};

export const CommandDashboard: React.FC<CommandDashboardProps> = ({
  data,
  theme,
  onNavigateSection,
  onOpenQuickCapture,
  onToggleTask,
}) => {
  const todayStr = getTodayStr();
  const currentMonthKey = getMonthKey(todayStr);

  // Motivational quote rotates by day of year and supports manual refresh
  const initialQuoteIdx = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return dayOfYear % MOTIVATIONAL_QUOTES.length;
  }, []);
  const [quoteIdx, setQuoteIdx] = useState(initialQuoteIdx);
  const quote = MOTIVATIONAL_QUOTES[quoteIdx % MOTIVATIONAL_QUOTES.length];

  const weeklyStats = useMemo(
    () => computeLevelProgress("week", data.goals, data.tasks),
    [data.goals, data.tasks]
  );
  const monthlyStats = useMemo(
    () => computeMonthProgress(currentMonthKey, data.goals, data.tasks),
    [currentMonthKey, data.goals, data.tasks]
  );
  const yearlyStats = useMemo(
    () => computeLevelProgress("year", data.goals, data.tasks),
    [data.goals, data.tasks]
  );

  // Active goals sorted by priority and closest deadline
  const activeGoals = useMemo(() => {
    const priorityRank = { High: 0, Medium: 1, Low: 2 };
    return data.goals
      .map((g) => ({
        goal: g,
        progress: computeGoalProgress(g, data.goals, data.tasks),
      }))
      .filter(({ goal, progress }) => !goal.completed && progress.pct < 100)
      .sort((a, b) => {
        const pDiff = priorityRank[a.goal.priority] - priorityRank[b.goal.priority];
        if (pDiff !== 0) return pDiff;
        if (a.goal.targetDate && b.goal.targetDate) {
          return a.goal.targetDate.localeCompare(b.goal.targetDate);
        }
        return a.goal.targetDate ? -1 : 1;
      })
      .slice(0, 6);
  }, [data.goals, data.tasks]);

  // Upcoming deadlines (planning deadlines + upcoming calendar events)
  const upcomingDeadlines = useMemo(() => {
    const syncDeadlines = getSynchronizedDeadlines(data)
      .filter((d) => !d.completed)
      .map((d) => ({
        id: d.id,
        sourceId: d.sourceId,
        sourceType: d.sourceType,
        title: d.title,
        date: d.date,
        kindLabel: d.levelLabel,
        category: d.category,
        priority: d.priority,
      }));

    const eventItems = data.events
      .filter((ev) => !ev.completed && ev.date >= todayStr)
      .map((ev) => ({
        id: `ev_${ev.id}`,
        sourceId: ev.id,
        sourceType: "event" as const,
        title: ev.title,
        date: ev.date,
        kindLabel: ev.time ? `Event · ${ev.time}` : "Calendar",
        category: ev.category,
        priority: ev.priority,
      }));

    return [...syncDeadlines, ...eventItems]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 7);
  }, [data, todayStr]);

  const openWeeklyTasks = useMemo(
    () => data.tasks.filter((t) => !t.completed).slice(0, 5),
    [data.tasks]
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Welcome Hero Header */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: "20px",
          paddingBottom: "20px",
          borderBottom: `1px solid ${theme.border}`,
        }}
      >
        <div style={{ maxWidth: "640px" }}>
          <div
            style={{
              fontSize: "13px",
              fontWeight: 500,
              color: theme.muted,
              marginBottom: "6px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <span>{formatLongDate(todayStr)}</span>
          </div>
          <h2
            className="tj-display"
            style={{
              fontSize: "clamp(1.75rem, 3vw, 2.35rem)",
              fontWeight: 700,
              letterSpacing: "-0.025em",
              lineHeight: 1.15,
              margin: 0,
              color: theme.text,
              textWrap: "balance",
            }}
          >
            Your year. Your direction.
          </h2>
          {data.visionStatement.trim() ? (
            <p
              style={{
                margin: "10px 0 0",
                fontSize: "14.5px",
                lineHeight: 1.55,
                color: theme.textSecondary,
              }}
            >
              {data.visionStatement}
            </p>
          ) : (
            <p
              style={{
                margin: "10px 0 0",
                fontSize: "14px",
                lineHeight: 1.55,
                color: theme.muted,
              }}
            >
              Define your 12-month vision in the Planning System to keep every week aligned.
            </p>
          )}
        </div>

        {/* Subtle Motivational Quote */}
        <div
          style={{
            maxWidth: "380px",
            padding: "14px 16px",
            borderRadius: "12px",
            background: theme.surface,
            border: `1px solid ${theme.border}`,
            display: "flex",
            flexDirection: "column",
            gap: "6px",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "13px",
              lineHeight: 1.5,
              color: theme.textSecondary,
              fontStyle: "italic",
            }}
          >
            “{quote.text}”
          </p>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "11.5px",
              color: theme.muted,
            }}
          >
            <span>— {quote.author}</span>
            <button
              type="button"
              onClick={() => setQuoteIdx((i) => (i + 1) % MOTIVATIONAL_QUOTES.length)}
              title="Next quote"
              className="tj-focus-visible"
              style={{
                background: "transparent",
                border: "none",
                color: theme.muted,
                cursor: "pointer",
                padding: "4px",
                borderRadius: "6px",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                fontSize: "11px",
              }}
            >
              <RefreshCw size={12} />
            </button>
          </div>
        </div>
      </div>

      {/* Progress Row: Weekly, Monthly, Yearly Overview */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: "16px",
        }}
      >
        {/* Weekly Progress */}
        <div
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
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "13px", fontWeight: 600, color: theme.textSecondary }}>
              Weekly progress
            </span>
            <span
              className="tj-mono"
              style={{
                fontSize: "20px",
                fontWeight: 700,
                color: theme.text,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {weeklyStats.pct}%
            </span>
          </div>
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
                width: `${weeklyStats.pct}%`,
                height: "100%",
                background: theme.accent,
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
              fontSize: "12px",
              color: theme.muted,
            }}
          >
            <span>
              {weeklyStats.totalItems === 0
                ? "No weekly items yet"
                : `${weeklyStats.completedItems} of ${weeklyStats.totalItems} completed`}
            </span>
            <button
              type="button"
              onClick={() => onNavigateSection("planning", "week")}
              className="tj-focus-visible"
              style={{
                background: "transparent",
                border: "none",
                color: theme.accentText,
                fontSize: "12px",
                fontWeight: 500,
                cursor: "pointer",
                padding: 0,
              }}
            >
              Open week
            </button>
          </div>
        </div>

        {/* Monthly Progress */}
        <div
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
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "13px", fontWeight: 600, color: theme.textSecondary }}>
              Monthly progress
            </span>
            <span
              className="tj-mono"
              style={{
                fontSize: "20px",
                fontWeight: 700,
                color: theme.text,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {monthlyStats.pct}%
            </span>
          </div>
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
                width: `${monthlyStats.pct}%`,
                height: "100%",
                background: theme.success,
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
              fontSize: "12px",
              color: theme.muted,
            }}
          >
            <span>
              {monthlyStats.totalItems === 0
                ? "No monthly objectives yet"
                : `${monthlyStats.completedItems} of ${monthlyStats.totalItems} achieved`}
            </span>
            <button
              type="button"
              onClick={() => onNavigateSection("planning", "month")}
              className="tj-focus-visible"
              style={{
                background: "transparent",
                border: "none",
                color: theme.accentText,
                fontSize: "12px",
                fontWeight: 500,
                cursor: "pointer",
                padding: 0,
              }}
            >
              Open month
            </button>
          </div>
        </div>

        {/* Yearly Progress */}
        <div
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
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "13px", fontWeight: 600, color: theme.textSecondary }}>
              One-year direction
            </span>
            <span
              className="tj-mono"
              style={{
                fontSize: "20px",
                fontWeight: 700,
                color: theme.text,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {yearlyStats.pct}%
            </span>
          </div>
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
                width: `${yearlyStats.pct}%`,
                height: "100%",
                background: theme.warning,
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
              fontSize: "12px",
              color: theme.muted,
            }}
          >
            <span>
              {yearlyStats.totalItems === 0
                ? "Set yearly goals"
                : `${yearlyStats.completedItems} of ${yearlyStats.totalItems} yearly goals`}
            </span>
            <button
              type="button"
              onClick={() => onNavigateSection("planning", "year")}
              className="tj-focus-visible"
              style={{
                background: "transparent",
                border: "none",
                color: theme.accentText,
                fontSize: "12px",
                fontWeight: 500,
                cursor: "pointer",
                padding: 0,
              }}
            >
              Open year
            </button>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace: Active Goals + Upcoming Deadlines */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
          gap: "20px",
          alignItems: "start",
        }}
      >
        {/* Left: Current Active Goals */}
        <section
          style={{
            background: theme.surface,
            border: `1px solid ${theme.border}`,
            borderRadius: "14px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Target size={16} color={theme.accent} />
              <h3 className="tj-display" style={{ margin: 0, fontSize: "15.5px", fontWeight: 600, color: theme.text }}>
                Current Active Goals
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onOpenQuickCapture("goal")}
              className="tj-focus-visible"
              style={{
                background: "transparent",
                border: `1px solid ${theme.border}`,
                color: theme.textSecondary,
                borderRadius: "8px",
                padding: "5px 10px",
                fontSize: "12px",
                fontWeight: 500,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                whiteSpace: "nowrap",
              }}
            >
              <Plus size={13} /> Add Goal
            </button>
          </div>

          {activeGoals.length === 0 ? (
            <div
              style={{
                padding: "28px 16px",
                textAlign: "center",
                color: theme.muted,
                borderTop: `1px solid ${theme.border}`,
              }}
            >
              <p style={{ margin: "0 0 12px", fontSize: "13.5px" }}>
                No active goals yet. Start by mapping your 1-Year, 6-Month, Monthly, or Weekly objectives.
              </p>
              <button
                type="button"
                onClick={() => onNavigateSection("planning", "year")}
                className="tj-focus-visible"
                style={{
                  background: theme.accent,
                  color: "#fff",
                  border: "none",
                  borderRadius: "8px",
                  padding: "8px 16px",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Create First Goal
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              {activeGoals.map(({ goal, progress }, idx) => {
                const catColor = getCategoryColor(goal.category, theme.mode);
                return (
                  <div
                    key={goal.id}
                    onClick={() => onNavigateSection("planning", goal.level)}
                    style={{
                      padding: "13px 4px",
                      borderTop: idx === 0 ? `1px solid ${theme.border}` : `1px solid ${theme.border}`,
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
                      <div>
                        <div style={{ fontSize: "14px", fontWeight: 600, color: theme.text }}>
                          {goal.title}
                        </div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            fontSize: "12px",
                            color: theme.muted,
                            marginTop: "3px",
                            flexWrap: "wrap",
                          }}
                        >
                          <span>{LEVEL_LABELS[goal.level]}</span>
                          <span aria-hidden="true">·</span>
                          <span style={{ color: catColor.text, fontWeight: 500 }}>{goal.category}</span>
                          {goal.targetDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tj-mono" style={{ fontVariantNumeric: "tabular-nums" }}>
                                Due {formatShortDate(goal.targetDate)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <span
                        className="tj-mono"
                        style={{
                          fontSize: "13px",
                          fontWeight: 700,
                          color: theme.text,
                          fontVariantNumeric: "tabular-nums",
                          flexShrink: 0,
                        }}
                      >
                        {progress.pct}%
                      </span>
                    </div>

                    <div
                      style={{
                        height: "4px",
                        borderRadius: "2px",
                        background: theme.surfaceSubtle,
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${progress.pct}%`,
                          height: "100%",
                          background: catColor.dot,
                          borderRadius: "2px",
                          transition: "width 0.2s ease",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Upcoming Deadlines & Open Weekly Tasks */}
        <section
          style={{
            background: theme.surface,
            border: `1px solid ${theme.border}`,
            borderRadius: "14px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Clock size={16} color={theme.warning} />
              <h3 className="tj-display" style={{ margin: 0, fontSize: "15.5px", fontWeight: 600, color: theme.text }}>
                Upcoming Deadlines
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection("calendar")}
              className="tj-focus-visible"
              style={{
                background: "transparent",
                border: `1px solid ${theme.border}`,
                color: theme.textSecondary,
                borderRadius: "8px",
                padding: "5px 10px",
                fontSize: "12px",
                fontWeight: 500,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              Open Calendar
            </button>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <div
              style={{
                padding: "28px 16px",
                textAlign: "center",
                color: theme.muted,
                borderTop: `1px solid ${theme.border}`,
              }}
            >
              <p style={{ margin: "0 0 12px", fontSize: "13.5px" }}>
                No upcoming deadlines or scheduled events. Add a task, goal target date, or calendar event.
              </p>
              <button
                type="button"
                onClick={() => onOpenQuickCapture("event")}
                className="tj-focus-visible"
                style={{
                  background: theme.surfaceSubtle,
                  color: theme.text,
                  border: `1px solid ${theme.borderStrong}`,
                  borderRadius: "8px",
                  padding: "8px 16px",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Schedule Event
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              {upcomingDeadlines.map((item) => {
                const diff = daysUntil(item.date, todayStr);
                const statusText =
                  diff < 0
                    ? `${Math.abs(diff)}d overdue`
                    : diff === 0
                    ? "Due today"
                    : diff === 1
                    ? "Tomorrow"
                    : `In ${diff}d`;
                const statusColor =
                  diff < 0 ? theme.danger : diff === 0 ? theme.warning : theme.muted;
                const catColor = getCategoryColor(item.category, theme.mode);

                return (
                  <div
                    key={item.id}
                    onClick={() =>
                      onNavigateSection(item.sourceType === "event" ? "calendar" : "planning")
                    }
                    style={{
                      padding: "11px 4px",
                      borderTop: `1px solid ${theme.border}`,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "12px",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: "13.5px",
                          fontWeight: 600,
                          color: theme.text,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {item.title}
                      </div>
                      <div
                        style={{
                          fontSize: "12px",
                          color: theme.muted,
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          marginTop: "2px",
                        }}
                      >
                        <span style={{ color: catColor.text }}>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.kindLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span style={{ color: getPriorityColor(item.priority, theme.mode) }}>
                          {item.priority}
                        </span>
                      </div>
                    </div>

                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div
                        className="tj-mono"
                        style={{
                          fontSize: "12px",
                          fontWeight: 600,
                          color: statusColor,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {statusText}
                      </div>
                      <div
                        className="tj-mono"
                        style={{
                          fontSize: "11px",
                          color: theme.muted,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {formatShortDate(item.date)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick Weekly Task Checklist if tasks exist */}
          {openWeeklyTasks.length > 0 && (
            <div style={{ borderTop: `1px solid ${theme.border}`, paddingTop: "14px" }}>
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: theme.muted,
                  marginBottom: "8px",
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <span>Open Weekly Tasks</span>
                <button
                  type="button"
                  onClick={() => onNavigateSection("planning", "week")}
                  style={{
                    background: "none",
                    border: "none",
                    color: theme.accentText,
                    fontSize: "12px",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  View all
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {openWeeklyTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onToggleTask(t.id)}
                    className="tj-focus-visible"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      background: theme.surfaceSubtle,
                      border: `1px solid ${theme.border}`,
                      cursor: "pointer",
                      textAlign: "left",
                      width: "100%",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                      <CheckCircle2 size={15} color={theme.muted} />
                      <span
                        style={{
                          fontSize: "13px",
                          color: theme.text,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {t.title}
                      </span>
                    </div>
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 600,
                        color: getPriorityColor(t.priority, theme.mode),
                        flexShrink: 0,
                      }}
                    >
                      {t.priority}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Quick Access Navigation Cards */}
      <div>
        <div style={{ fontSize: "13px", fontWeight: 600, color: theme.muted, marginBottom: "12px" }}>
          Quick Access
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "12px",
          }}
        >
          {[
            {
              title: "Planning System",
              desc: "1-Year vision, 6-Month, Monthly & Weekly plans",
              icon: Layers,
              color: theme.accent,
              action: () => onNavigateSection("planning", "year"),
              stat: `${data.goals.length} goals · ${data.tasks.length} tasks`,
            },
            {
              title: "Apple Calendar",
              desc: "Month, Week & Day schedule synced with deadlines",
              icon: Calendar,
              color: theme.success,
              action: () => onNavigateSection("calendar"),
              stat: `${data.events.length} scheduled items`,
            },
            {
              title: "Idea Vault",
              desc: "Capture strategies, business ideas & future plans",
              icon: Lightbulb,
              color: theme.warning,
              action: () => onNavigateSection("ideas"),
              stat: `${data.ideas.length} saved notes`,
            },
            {
              title: "Progress & Reviews",
              desc: "Weekly & monthly reviews with execution charts",
              icon: TrendingUp,
              color: theme.accentText,
              action: () => onNavigateSection("reviews"),
              stat: `${data.weeklyReviews.length + data.monthlyReviews.length} reviews logged`,
            },
          ].map((card) => {
            const IconComp = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={card.action}
                className="tj-focus-visible"
                style={{
                  background: theme.surface,
                  border: `1px solid ${theme.border}`,
                  borderRadius: "14px",
                  padding: "16px 18px",
                  textAlign: "left",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: "12px",
                  transition: "border-color 0.15s ease, transform 0.15s cubic-bezier(0.16, 1, 0.3, 1)",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = theme.borderStrong;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = theme.border;
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                  <IconComp size={18} color={card.color} />
                  <ArrowRight size={14} color={theme.muted} />
                </div>
                <div>
                  <div className="tj-display" style={{ fontSize: "14.5px", fontWeight: 600, color: theme.text }}>
                    {card.title}
                  </div>
                  <div style={{ fontSize: "12px", color: theme.muted, marginTop: "4px", lineHeight: 1.45 }}>
                    {card.desc}
                  </div>
                </div>
                <div
                  className="tj-mono"
                  style={{ fontSize: "11.5px", color: theme.textSecondary, fontVariantNumeric: "tabular-nums" }}
                >
                  {card.stat}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Planning Horizon Strip */}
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
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Presentation size={17} color={theme.accent} />
          <span style={{ fontSize: "13.5px", fontWeight: 600, color: theme.text }}>
            Jump directly to planning horizon:
          </span>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {(["year", "six_month", "month", "week"] as PlanLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => onNavigateSection("planning", lvl)}
              className="tj-focus-visible"
              style={{
                padding: "7px 14px",
                borderRadius: "8px",
                background: theme.surfaceSubtle,
                border: `1px solid ${theme.border}`,
                color: theme.text,
                fontSize: "12.5px",
                fontWeight: 500,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {LEVEL_LABELS[lvl]} Plan
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
