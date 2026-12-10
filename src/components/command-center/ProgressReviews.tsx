import React, { useState, useMemo } from "react";
import { Pencil, Plus, Trash2, CheckCircle2 } from "lucide-react";
import {
  CommandCategory,
  CommandCenterData,
  MonthlyReview,
  PlanLevel,
  WeeklyReview,
} from "../../types";
import {
  COMMAND_CATEGORIES,
  computeGoalProgress,
  computeLevelProgress,
  computeMonthProgress,
  createUid,
  formatShortDate,
  getMonthKey,
  getTodayStr,
  getWeekBounds,
} from "../../utils/commandCenterStorage";
import { CommandThemeTokens, getCategoryColor } from "./theme";

interface ProgressReviewsProps {
  data: CommandCenterData;
  theme: CommandThemeTokens;
  onSaveWeeklyReview: (rev: WeeklyReview) => void;
  onDeleteWeeklyReview: (id: string) => void;
  onSaveMonthlyReview: (rev: MonthlyReview) => void;
  onDeleteMonthlyReview: (id: string) => void;
}

export const ProgressReviews: React.FC<ProgressReviewsProps> = ({
  data,
  theme,
  onSaveWeeklyReview,
  onDeleteWeeklyReview,
  onSaveMonthlyReview,
  onDeleteMonthlyReview,
}) => {
  const [reviewTab, setReviewTab] = useState<"weekly" | "monthly">("weekly");
  const todayStr = getTodayStr();
  const currentWeek = getWeekBounds(todayStr);
  const currentMonth = getMonthKey(todayStr);

  // Weekly Review form state
  const [editingWeeklyId, setEditingWeeklyId] = useState<string | null>(null);
  const [wStart, setWStart] = useState(currentWeek.start);
  const [wEnd, setWEnd] = useState(currentWeek.end);
  const [wPlanned, setWPlanned] = useState("");
  const [wAccomplished, setWAccomplished] = useState("");
  const [wIncomplete, setWIncomplete] = useState("");
  const [wWentWrong, setWWentWrong] = useState("");
  const [wImprove, setWImprove] = useState("");
  const [wSavedMsg, setWSavedMsg] = useState("");

  // Monthly Review form state
  const [editingMonthlyId, setEditingMonthlyId] = useState<string | null>(null);
  const [mKey, setMKey] = useState(currentMonth);
  const [mPlannedVsAchieved, setMPlannedVsAchieved] = useState("");
  const [mPct, setMPct] = useState<number>(() =>
    computeMonthProgress(currentMonth, data.goals, data.tasks).pct
  );
  const [mAchievements, setMAchievements] = useState("");
  const [mChallenges, setMChallenges] = useState("");
  const [mLessons, setMLessons] = useState("");
  const [mNextFocus, setMNextFocus] = useState("");
  const [mSavedMsg, setMSavedMsg] = useState("");

  // Real progress metrics across the 4 planning levels
  const horizonStats = useMemo(() => {
    const levels: Array<{ id: PlanLevel; label: string }> = [
      { id: "year", label: "One Year" },
      { id: "six_month", label: "Six Month" },
      { id: "month", label: "Monthly" },
      { id: "week", label: "Weekly" },
    ];
    return levels.map((l) => ({
      ...l,
      ...computeLevelProgress(l.id, data.goals, data.tasks),
    }));
  }, [data.goals, data.tasks]);

  // Real category breakdown across all goals & tasks
  const categoryChartStats = useMemo(() => {
    return COMMAND_CATEGORIES.map((cat: CommandCategory) => {
      const catGoals = data.goals.filter((g) => g.category === cat);
      const catTasks = data.tasks.filter((t) => t.category === cat);
      const total = catGoals.length + catTasks.length;
      if (total === 0) return { category: cat, pct: 0, count: 0 };

      let sum = 0;
      catGoals.forEach((g) => {
        sum += computeGoalProgress(g, data.goals, data.tasks).pct;
      });
      catTasks.forEach((t) => {
        sum += t.completed ? 100 : 0;
      });
      return {
        category: cat,
        pct: Math.round(sum / total),
        count: total,
      };
    });
  }, [data.goals, data.tasks]);

  const activeWeekSnapshot = useMemo(
    () => computeLevelProgress("week", data.goals, data.tasks),
    [data.goals, data.tasks]
  );

  const handleSaveWeekly = (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const existing = editingWeeklyId
      ? data.weeklyReviews.find((r) => r.id === editingWeeklyId)
      : null;

    const rev: WeeklyReview = existing
      ? {
          ...existing,
          weekStartDate: wStart,
          weekEndDate: wEnd,
          planned: wPlanned.trim(),
          accomplished: wAccomplished.trim(),
          incomplete: wIncomplete.trim(),
          wentWrong: wWentWrong.trim(),
          improveNextWeek: wImprove.trim(),
          updatedAt: nowIso,
        }
      : {
          id: createUid("wrev"),
          weekStartDate: wStart,
          weekEndDate: wEnd,
          planned: wPlanned.trim(),
          accomplished: wAccomplished.trim(),
          incomplete: wIncomplete.trim(),
          wentWrong: wWentWrong.trim(),
          improveNextWeek: wImprove.trim(),
          completionRateSnapshot: activeWeekSnapshot.pct,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

    onSaveWeeklyReview(rev);
    setEditingWeeklyId(null);
    setWPlanned("");
    setWAccomplished("");
    setWIncomplete("");
    setWWentWrong("");
    setWImprove("");
    setWSavedMsg("Weekly review saved.");
    setTimeout(() => setWSavedMsg(""), 2500);
  };

  const handleSaveMonthly = (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const existing = editingMonthlyId
      ? data.monthlyReviews.find((r) => r.id === editingMonthlyId)
      : null;

    const rev: MonthlyReview = existing
      ? {
          ...existing,
          monthKey: mKey,
          plannedVsAchieved: mPlannedVsAchieved.trim(),
          completionPct: mPct,
          majorAchievements: mAchievements.trim(),
          challenges: mChallenges.trim(),
          lessonsLearned: mLessons.trim(),
          nextMonthFocus: mNextFocus.trim(),
          updatedAt: nowIso,
        }
      : {
          id: createUid("mrev"),
          monthKey: mKey,
          plannedVsAchieved: mPlannedVsAchieved.trim(),
          completionPct: mPct,
          majorAchievements: mAchievements.trim(),
          challenges: mChallenges.trim(),
          lessonsLearned: mLessons.trim(),
          nextMonthFocus: mNextFocus.trim(),
          createdAt: nowIso,
          updatedAt: nowIso,
        };

    onSaveMonthlyReview(rev);
    setEditingMonthlyId(null);
    setMPlannedVsAchieved("");
    setMAchievements("");
    setMChallenges("");
    setMLessons("");
    setMNextFocus("");
    setMSavedMsg("Monthly review saved.");
    setTimeout(() => setMSavedMsg(""), 2500);
  };

  const autofillWeeklyFromTasks = () => {
    const done = data.tasks.filter((t) => t.completed).map((t) => `• ${t.title}`);
    const open = data.tasks.filter((t) => !t.completed).map((t) => `• ${t.title}`);
    const weekGoals = data.goals
      .filter((g) => g.level === "week")
      .map((g) => `• ${g.title}`);

    if (weekGoals.length > 0 || data.tasks.length > 0) {
      if (!wPlanned.trim()) {
        setWPlanned([...weekGoals, ...data.tasks.map((t) => `• ${t.title}`)].join("\n"));
      }
      if (!wAccomplished.trim() && done.length > 0) {
        setWAccomplished(done.join("\n"));
      }
      if (!wIncomplete.trim() && open.length > 0) {
        setWIncomplete(open.join("\n"));
      }
    }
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
    fontWeight: 600,
    color: theme.textSecondary,
    marginBottom: "6px",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
      {/* Charts Row: Horizon Progress + Category Execution */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "16px",
        }}
      >
        {/* Planning Horizons SVG Progress Chart */}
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
          <div>
            <h3 className="tj-display" style={{ margin: 0, fontSize: "15.5px", fontWeight: 600, color: theme.text }}>
              Execution Across Planning Horizons
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: "12.5px", color: theme.muted }}>
              Live completion across your 1-Year, 6-Month, Monthly, and Weekly plans.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {horizonStats.map((h) => (
              <div key={h.id} style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                  <span style={{ fontWeight: 600, color: theme.text }}>
                    {h.label}{" "}
                    <span style={{ fontWeight: 400, color: theme.muted }}>
                      ({h.totalItems} {h.totalItems === 1 ? "item" : "items"})
                    </span>
                  </span>
                  <span className="tj-mono" style={{ fontWeight: 700, color: theme.text, fontVariantNumeric: "tabular-nums" }}>
                    {h.pct}%
                  </span>
                </div>
                <div
                  style={{
                    height: "8px",
                    borderRadius: "4px",
                    background: theme.surfaceSubtle,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${h.pct}%`,
                      height: "100%",
                      background: h.pct === 100 ? theme.success : theme.accent,
                      borderRadius: "4px",
                      transition: "width 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Category Performance Chart */}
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
          <div>
            <h3 className="tj-display" style={{ margin: 0, fontSize: "15.5px", fontWeight: 600, color: theme.text }}>
              Progress by Life & Work Category
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: "12.5px", color: theme.muted }}>
              Combined goal and task progress per focus area.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {categoryChartStats.map((c) => {
              const catColor = getCategoryColor(c.category, theme.mode);
              return (
                <div key={c.category} style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ width: "135px", fontSize: "12px", color: theme.textSecondary, flexShrink: 0 }}>
                    {c.category}{" "}
                    <span className="tj-mono" style={{ color: theme.muted }}>
                      ({c.count})
                    </span>
                  </div>
                  <div
                    style={{
                      flex: 1,
                      height: "8px",
                      borderRadius: "4px",
                      background: theme.surfaceSubtle,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${c.pct}%`,
                        height: "100%",
                        background: catColor.dot,
                        borderRadius: "4px",
                        transition: "width 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
                      }}
                    />
                  </div>
                  <span
                    className="tj-mono"
                    style={{
                      width: "38px",
                      textAlign: "right",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: theme.text,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {c.pct}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Review Mode Toggle */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div
          style={{
            display: "flex",
            padding: "4px",
            borderRadius: "10px",
            background: theme.surface,
            border: `1px solid ${theme.border}`,
          }}
        >
          <button
            type="button"
            onClick={() => setReviewTab("weekly")}
            className="tj-focus-visible"
            style={{
              padding: "8px 16px",
              borderRadius: "7px",
              border: "none",
              background: reviewTab === "weekly" ? theme.accent : "transparent",
              color: reviewTab === "weekly" ? "#fff" : theme.textSecondary,
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Weekly Review ({data.weeklyReviews.length})
          </button>
          <button
            type="button"
            onClick={() => setReviewTab("monthly")}
            className="tj-focus-visible"
            style={{
              padding: "8px 16px",
              borderRadius: "7px",
              border: "none",
              background: reviewTab === "monthly" ? theme.accent : "transparent",
              color: reviewTab === "monthly" ? "#fff" : theme.textSecondary,
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Monthly Review ({data.monthlyReviews.length})
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* WEEKLY REVIEW FORM + SAVED HISTORY                                */}
      {/* ================================================================= */}
      {reviewTab === "weekly" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "20px", alignItems: "start" }}>
          <form
            onSubmit={handleSaveWeekly}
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
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <div>
                <h3 className="tj-display" style={{ margin: 0, fontSize: "16.5px", fontWeight: 700, color: theme.text }}>
                  {editingWeeklyId ? "Edit Weekly Review" : "Weekly Review"}
                </h3>
                <span className="tj-mono" style={{ fontSize: "12px", color: theme.muted }}>
                  Current week completion: {activeWeekSnapshot.pct}%
                </span>
              </div>
              <button
                type="button"
                onClick={autofillWeeklyFromTasks}
                style={{
                  padding: "6px 10px",
                  borderRadius: "7px",
                  border: `1px solid ${theme.borderStrong}`,
                  background: theme.surfaceSubtle,
                  color: theme.textSecondary,
                  fontSize: "12px",
                  cursor: "pointer",
                }}
              >
                Pull from Weekly Tasks
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={labelStyle}>Week Start</label>
                <input type="date" style={inputStyle} value={wStart} onChange={(e) => setWStart(e.target.value)} />
              </div>
              <div>
                <label style={labelStyle}>Week End</label>
                <input type="date" style={inputStyle} value={wEnd} onChange={(e) => setWEnd(e.target.value)} />
              </div>
            </div>

            <div>
              <label style={labelStyle}>What did I plan?</label>
              <textarea
                rows={2}
                style={{ ...inputStyle, resize: "vertical" }}
                placeholder="Key weekly objectives and commitments..."
                value={wPlanned}
                onChange={(e) => setWPlanned(e.target.value)}
              />
            </div>

            <div>
              <label style={labelStyle}>What did I accomplish?</label>
              <textarea
                rows={2}
                style={{ ...inputStyle, resize: "vertical" }}
                placeholder="Completed goals, wins, and milestones..."
                value={wAccomplished}
                onChange={(e) => setWAccomplished(e.target.value)}
              />
            </div>

            <div>
              <label style={labelStyle}>What remained incomplete?</label>
              <textarea
                rows={2}
                style={{ ...inputStyle, resize: "vertical" }}
                placeholder="Unfinished items and carry-overs..."
                value={wIncomplete}
                onChange={(e) => setWIncomplete(e.target.value)}
              />
            </div>

            <div>
              <label style={labelStyle}>What went wrong?</label>
              <textarea
                rows={2}
                style={{ ...inputStyle, resize: "vertical" }}
                placeholder="Bottlenecks, distractions, or execution slips..."
                value={wWentWrong}
                onChange={(e) => setWWentWrong(e.target.value)}
              />
            </div>

            <div>
              <label style={labelStyle}>What should I improve next week?</label>
              <textarea
                rows={2}
                style={{ ...inputStyle, resize: "vertical" }}
                placeholder="Concrete adjustments for next week..."
                value={wImprove}
                onChange={(e) => setWImprove(e.target.value)}
              />
            </div>

            {wSavedMsg && (
              <div style={{ fontSize: "12.5px", color: theme.success, display: "flex", alignItems: "center", gap: "6px" }}>
                <CheckCircle2 size={14} /> {wSavedMsg}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              {editingWeeklyId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingWeeklyId(null);
                    setWPlanned("");
                    setWAccomplished("");
                    setWIncomplete("");
                    setWWentWrong("");
                    setWImprove("");
                  }}
                  style={{
                    padding: "9px 14px",
                    borderRadius: "8px",
                    background: "transparent",
                    border: `1px solid ${theme.borderStrong}`,
                    color: theme.textSecondary,
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="submit"
                style={{
                  padding: "9px 18px",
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
                }}
              >
                <Plus size={14} /> {editingWeeklyId ? "Update Review" : "Save Weekly Review"}
              </button>
            </div>
          </form>

          {/* Past Weekly Reviews */}
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ fontSize: "13px", fontWeight: 600, color: theme.muted }}>
              Saved Weekly Reviews ({data.weeklyReviews.length})
            </div>
            {data.weeklyReviews.length === 0 ? (
              <div
                style={{
                  background: theme.surface,
                  border: `1px solid ${theme.border}`,
                  borderRadius: "14px",
                  padding: "28px 18px",
                  textAlign: "center",
                  color: theme.muted,
                  fontSize: "13.5px",
                }}
              >
                No weekly reviews logged yet. Reflect at the end of your week to track patterns.
              </div>
            ) : (
              data.weeklyReviews
                .slice()
                .sort((a, b) => b.weekStartDate.localeCompare(a.weekStartDate))
                .map((rev) => (
                  <div
                    key={rev.id}
                    style={{
                      background: theme.surface,
                      border: `1px solid ${theme.border}`,
                      borderRadius: "14px",
                      padding: "16px 18px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <div className="tj-display" style={{ fontSize: "14.5px", fontWeight: 600, color: theme.text }}>
                          {formatShortDate(rev.weekStartDate)} – {formatShortDate(rev.weekEndDate)}
                        </div>
                        <span className="tj-mono" style={{ fontSize: "12px", color: theme.accentText }}>
                          Week completion: {rev.completionRateSnapshot}%
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: "4px" }}>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingWeeklyId(rev.id);
                            setWStart(rev.weekStartDate);
                            setWEnd(rev.weekEndDate);
                            setWPlanned(rev.planned);
                            setWAccomplished(rev.accomplished);
                            setWIncomplete(rev.incomplete);
                            setWWentWrong(rev.wentWrong);
                            setWImprove(rev.improveNextWeek);
                          }}
                          style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer", padding: "5px" }}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteWeeklyReview(rev.id)}
                          style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer", padding: "5px" }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {[
                      { label: "Planned", val: rev.planned },
                      { label: "Accomplished", val: rev.accomplished },
                      { label: "Incomplete", val: rev.incomplete },
                      { label: "What went wrong", val: rev.wentWrong },
                      { label: "Improve next week", val: rev.improveNextWeek },
                    ]
                      .filter((f) => f.val)
                      .map((f) => (
                        <div key={f.label} style={{ fontSize: "13px", lineHeight: 1.5 }}>
                          <span style={{ fontWeight: 600, color: theme.muted }}>{f.label}: </span>
                          <span style={{ color: theme.textSecondary, whiteSpace: "pre-wrap" }}>{f.val}</span>
                        </div>
                      ))}
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MONTHLY REVIEW FORM + SAVED HISTORY                               */}
      {/* ================================================================= */}
      {reviewTab === "monthly" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "20px", alignItems: "start" }}>
          <form
            onSubmit={handleSaveMonthly}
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
            <h3 className="tj-display" style={{ margin: 0, fontSize: "16.5px", fontWeight: 700, color: theme.text }}>
              {editingMonthlyId ? "Edit Monthly Review" : "Monthly Review"}
            </h3>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={labelStyle}>Month</label>
                <input
                  type="month"
                  style={inputStyle}
                  value={mKey}
                  onChange={(e) => {
                    const nextKey = e.target.value;
                    setMKey(nextKey);
                    setMPct(computeMonthProgress(nextKey, data.goals, data.tasks).pct);
                  }}
                />
              </div>
              <div>
                <label style={labelStyle}>Goal Completion %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  style={inputStyle}
                  value={mPct}
                  onChange={(e) => setMPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Planned vs achieved</label>
              <textarea
                rows={2}
                style={{ ...inputStyle, resize: "vertical" }}
                placeholder="Compare your initial monthly objectives against actual outcomes..."
                value={mPlannedVsAchieved}
                onChange={(e) => setMPlannedVsAchieved(e.target.value)}
              />
            </div>

            <div>
              <label style={labelStyle}>Major achievements</label>
              <textarea
                rows={2}
                style={{ ...inputStyle, resize: "vertical" }}
                placeholder="Biggest wins and breakthroughs this month..."
                value={mAchievements}
                onChange={(e) => setMAchievements(e.target.value)}
              />
            </div>

            <div>
              <label style={labelStyle}>Challenges</label>
              <textarea
                rows={2}
                style={{ ...inputStyle, resize: "vertical" }}
                placeholder="Obstacles faced and where momentum dipped..."
                value={mChallenges}
                onChange={(e) => setMChallenges(e.target.value)}
              />
            </div>

            <div>
              <label style={labelStyle}>Lessons learned</label>
              <textarea
                rows={2}
                style={{ ...inputStyle, resize: "vertical" }}
                placeholder="Key insights to carry forward..."
                value={mLessons}
                onChange={(e) => setMLessons(e.target.value)}
              />
            </div>

            <div>
              <label style={labelStyle}>Next month's focus</label>
              <textarea
                rows={2}
                style={{ ...inputStyle, resize: "vertical" }}
                placeholder="Top 1–3 priorities for next month..."
                value={mNextFocus}
                onChange={(e) => setMNextFocus(e.target.value)}
              />
            </div>

            {mSavedMsg && (
              <div style={{ fontSize: "12.5px", color: theme.success, display: "flex", alignItems: "center", gap: "6px" }}>
                <CheckCircle2 size={14} /> {mSavedMsg}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              {editingMonthlyId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMonthlyId(null);
                    setMPlannedVsAchieved("");
                    setMAchievements("");
                    setMChallenges("");
                    setMLessons("");
                    setMNextFocus("");
                  }}
                  style={{
                    padding: "9px 14px",
                    borderRadius: "8px",
                    background: "transparent",
                    border: `1px solid ${theme.borderStrong}`,
                    color: theme.textSecondary,
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="submit"
                style={{
                  padding: "9px 18px",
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
                }}
              >
                <Plus size={14} /> {editingMonthlyId ? "Update Review" : "Save Monthly Review"}
              </button>
            </div>
          </form>

          {/* Past Monthly Reviews */}
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ fontSize: "13px", fontWeight: 600, color: theme.muted }}>
              Saved Monthly Reviews ({data.monthlyReviews.length})
            </div>
            {data.monthlyReviews.length === 0 ? (
              <div
                style={{
                  background: theme.surface,
                  border: `1px solid ${theme.border}`,
                  borderRadius: "14px",
                  padding: "28px 18px",
                  textAlign: "center",
                  color: theme.muted,
                  fontSize: "13.5px",
                }}
              >
                No monthly reviews logged yet. Summarize your month to measure long-term trajectory.
              </div>
            ) : (
              data.monthlyReviews
                .slice()
                .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
                .map((rev) => (
                  <div
                    key={rev.id}
                    style={{
                      background: theme.surface,
                      border: `1px solid ${theme.border}`,
                      borderRadius: "14px",
                      padding: "16px 18px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <div className="tj-display" style={{ fontSize: "15px", fontWeight: 600, color: theme.text }}>
                          {rev.monthKey}
                        </div>
                        <span className="tj-mono" style={{ fontSize: "12px", color: theme.success }}>
                          Goal completion: {rev.completionPct}%
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: "4px" }}>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMonthlyId(rev.id);
                            setMKey(rev.monthKey);
                            setMPct(rev.completionPct);
                            setMPlannedVsAchieved(rev.plannedVsAchieved);
                            setMAchievements(rev.majorAchievements);
                            setMChallenges(rev.challenges);
                            setMLessons(rev.lessonsLearned);
                            setMNextFocus(rev.nextMonthFocus);
                          }}
                          style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer", padding: "5px" }}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMonthlyReview(rev.id)}
                          style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer", padding: "5px" }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {[
                      { label: "Planned vs achieved", val: rev.plannedVsAchieved },
                      { label: "Major achievements", val: rev.majorAchievements },
                      { label: "Challenges", val: rev.challenges },
                      { label: "Lessons learned", val: rev.lessonsLearned },
                      { label: "Next month's focus", val: rev.nextMonthFocus },
                    ]
                      .filter((f) => f.val)
                      .map((f) => (
                        <div key={f.label} style={{ fontSize: "13px", lineHeight: 1.5 }}>
                          <span style={{ fontWeight: 600, color: theme.muted }}>{f.label}: </span>
                          <span style={{ color: theme.textSecondary, whiteSpace: "pre-wrap" }}>{f.val}</span>
                        </div>
                      ))}
                  </div>
                ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
