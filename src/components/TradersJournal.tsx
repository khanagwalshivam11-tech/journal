import React, { useState, useMemo } from "react";
import {
  ReflectionEntry,
  ReflectionCategory,
  Trade,
  Account,
} from "../types";
import {
  classifyReflection,
  analyzeRepeatedMistakes,
  analyzeLessons,
  analyzePositiveBehaviors,
} from "../utils/reflectionClassifier";

interface TradersJournalProps {
  reflections: ReflectionEntry[];
  trades: Trade[];
  activeAccount: Account | null;
  onSaveReflection: (entry: ReflectionEntry) => void;
  onUpdateReflection: (entry: ReflectionEntry) => void;
  onDeleteReflection: (id: string) => void;
  onNavigateToTrade?: (tradeId: string) => void;
  preselectedTradeId?: string | null;
  onRunBackfill?: () => { backfilledCount: number; scannedCount: number };
}

const CATEGORY_META: Record<
  ReflectionCategory,
  { label: string; icon: string; bg: string; border: string; color: string }
> = {
  MISTAKE: {
    label: "Mistake",
    icon: "⚠️",
    bg: "rgba(248, 113, 113, 0.12)",
    border: "rgba(248, 113, 113, 0.28)",
    color: "#f87171",
  },
  LESSON: {
    label: "Lesson",
    icon: "💡",
    bg: "rgba(245, 158, 11, 0.12)",
    border: "rgba(245, 158, 11, 0.28)",
    color: "#fbbf24",
  },
  GOOD_TRADE: {
    label: "Good Trade / Win",
    icon: "🎯",
    bg: "rgba(16, 185, 129, 0.12)",
    border: "rgba(16, 185, 129, 0.28)",
    color: "#10b981",
  },
  GRATITUDE: {
    label: "Gratitude",
    icon: "🙏",
    bg: "rgba(168, 85, 247, 0.12)",
    border: "rgba(168, 85, 247, 0.28)",
    color: "#c084fc",
  },
};

const fmtDateDisplay = (d: string) => {
  try {
    return new Date(d + "T00:00:00").toLocaleDateString(undefined, {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  } catch {
    return d;
  }
};

const fmtMoney = (n: number) =>
  (n < 0 ? "-" : "") +
  "$" +
  Math.abs(n).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export function TradersJournal({
  reflections,
  trades,
  activeAccount,
  onSaveReflection,
  onUpdateReflection,
  onDeleteReflection,
  onNavigateToTrade,
  preselectedTradeId,
  onRunBackfill,
}: TradersJournalProps) {
  // View states
  const [timeframeFilter, setTimeframeFilter] = useState<"all" | "7d">("all");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | ReflectionCategory>("ALL");
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "HISTORICAL" | "FUTURE">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [backfillStatusMessage, setBackfillStatusMessage] = useState<string | null>(null);
  const [isScanningBackfill, setIsScanningBackfill] = useState(false);

  // Composer states
  const [newText, setNewText] = useState("");
  const [selectedTradeId, setSelectedTradeId] = useState<string>(preselectedTradeId || "");
  const [manualCategoryOverride, setManualCategoryOverride] = useState<ReflectionCategory | "AUTO">("AUTO");

  // Edit states
  const [editingEntry, setEditingEntry] = useState<ReflectionEntry | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<ReflectionEntry | null>(null);

  // Historical vs Future reflections counts
  const historicalCount = useMemo(() => reflections.filter((r) => r.isHistoricalBackfill).length, [reflections]);
  const futureCount = useMemo(() => reflections.filter((r) => !r.isHistoricalBackfill).length, [reflections]);

  // Filter reflections by timeframe (7 days vs All time)
  const now = new Date();
  const sevenDaysAgoStr = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const activeTimeframeReflections = useMemo(() => {
    if (timeframeFilter === "7d") {
      return reflections.filter((r) => r.date >= sevenDaysAgoStr);
    }
    return reflections;
  }, [reflections, timeframeFilter, sevenDaysAgoStr]);

  // Analytics derived from active timeframe reflections
  const repeatedMistakesData = useMemo(
    () => analyzeRepeatedMistakes(activeTimeframeReflections),
    [activeTimeframeReflections]
  );
  const keyLessons = useMemo(
    () => analyzeLessons(activeTimeframeReflections),
    [activeTimeframeReflections]
  );
  const positiveBehaviors = useMemo(
    () => analyzePositiveBehaviors(activeTimeframeReflections),
    [activeTimeframeReflections]
  );

  // Review Summary Metrics
  const summaryStats = useMemo(() => {
    const total = activeTimeframeReflections.length;
    const mistakes = activeTimeframeReflections.filter((r) => r.category === "MISTAKE").length;
    const lessons = activeTimeframeReflections.filter((r) => r.category === "LESSON").length;
    const goodTrades = activeTimeframeReflections.filter((r) => r.category === "GOOD_TRADE").length;
    const gratitude = activeTimeframeReflections.filter((r) => r.category === "GRATITUDE").length;
    const topMistake = repeatedMistakesData.mostRepeated[0]?.theme || "None yet";
    return { total, mistakes, lessons, goodTrades, gratitude, topMistake };
  }, [activeTimeframeReflections, repeatedMistakesData]);

  // Real-time classification preview for composer
  const liveClassification = useMemo(() => {
    if (!newText.trim()) return null;
    const res = classifyReflection(newText);
    if (manualCategoryOverride !== "AUTO") {
      return {
        ...res,
        category: manualCategoryOverride,
      };
    }
    return res;
  }, [newText, manualCategoryOverride]);

  // Handle composer submit
  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newText.trim();
    if (!clean) return;

    const classification = classifyReflection(clean);
    const finalCategory =
      manualCategoryOverride !== "AUTO" ? manualCategoryOverride : classification.category;

    const todayStr = new Date().toISOString().slice(0, 10);
    const nowTimeStr = new Date().toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    let tradeRef = undefined;
    if (selectedTradeId) {
      const linked = trades.find((t) => t.id === selectedTradeId);
      if (linked) {
        const sortedTrades = [...trades].sort((a, b) => a.date.localeCompare(b.date));
        const tradeIndex = sortedTrades.findIndex((t) => t.id === linked.id);
        tradeRef = {
          tradeId: linked.id,
          tradeNumber: tradeIndex >= 0 ? tradeIndex + 1 : undefined,
          symbol: linked.symbol,
          date: linked.date,
          direction: linked.direction,
          pnl: linked.pnl,
          r: linked.r,
        };
      }
    }

    const newEntry: ReflectionEntry = {
      id: "ref_" + Math.random().toString(36).slice(2, 10),
      createdAt: new Date().toISOString(),
      date: todayStr,
      time: nowTimeStr,
      text: clean,
      category: finalCategory,
      themeTag: classification.themeTag,
      actionableReminder: classification.actionableReminder,
      accountId: activeAccount?.id,
      tradeId: selectedTradeId || undefined,
      tradeReference: tradeRef,
    };

    onSaveReflection(newEntry);
    setNewText("");
    setSelectedTradeId("");
    setManualCategoryOverride("AUTO");
  };

  // Filtered timeline entries
  const timelineEntries = useMemo(() => {
    return activeTimeframeReflections
      .filter((r) => {
        if (categoryFilter !== "ALL" && r.category !== categoryFilter) {
          return false;
        }
        if (sourceFilter === "HISTORICAL" && !r.isHistoricalBackfill) {
          return false;
        }
        if (sourceFilter === "FUTURE" && r.isHistoricalBackfill) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchText = r.text.toLowerCase().includes(q);
          const matchTheme = r.themeTag.toLowerCase().includes(q);
          const matchSymbol = r.tradeReference?.symbol.toLowerCase().includes(q);
          return matchText || matchTheme || matchSymbol;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [activeTimeframeReflections, categoryFilter, sourceFilter, searchQuery]);

  return (
    <div style={{ maxWidth: "1140px", margin: "0 auto" }}>
      {/* ------------------------------------------------------------- */}
      {/* 1. Header & Section Intro */}
      {/* ------------------------------------------------------------- */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: "20px",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ fontSize: "22px" }}>📖</span>
            <h2
              className="tj-display"
              style={{
                fontSize: "20px",
                margin: 0,
                fontWeight: 700,
                color: "#fff",
                letterSpacing: "-0.01em",
              }}
            >
              Trader’s Journal & Reflections
            </h2>
            <span
              className="tj-badge"
              style={{
                background: "rgba(99, 102, 241, 0.15)",
                color: "#818cf8",
                fontSize: "11px",
              }}
            >
              {reflections.length} {reflections.length === 1 ? "Entry" : "Entries"}
              {historicalCount > 0 && ` (${historicalCount} historical · ${futureCount} written)`}
            </span>
          </div>
          <p
            style={{
              fontSize: "13px",
              color: "#9ca3af",
              margin: "6px 0 0 32px",
              lineHeight: 1.5,
              maxWidth: "680px",
            }}
          >
            Review trading psychology, recurring execution mistakes, key market lessons, and positive habits after each trade.
          </p>
        </div>

        {/* Action Controls: Sync Historical Trades & Timeframe Scope Toggle */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          {onRunBackfill && (
            <button
              type="button"
              onClick={() => {
                setIsScanningBackfill(true);
                setTimeout(() => {
                  const res = onRunBackfill();
                  setIsScanningBackfill(false);
                  if (res.backfilledCount > 0) {
                    setBackfillStatusMessage(`✨ Backfilled ${res.backfilledCount} new reflections from ${res.scannedCount} historical trades!`);
                  } else {
                    setBackfillStatusMessage(`Scanned ${res.scannedCount} historical trades — all trade notes are up to date.`);
                  }
                  setTimeout(() => setBackfillStatusMessage(null), 5000);
                }, 300);
              }}
              className="tj-focus-visible"
              style={{
                padding: "6px 12px",
                borderRadius: "8px",
                border: "1px solid #374151",
                background: "#16161d",
                color: "#d1d5db",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
              title="Scan all historical trades and automatically extract any trade notes or reflections"
            >
              <span>🔄</span> {isScanningBackfill ? "Scanning Trades..." : "Sync Historical Trades"}
            </button>
          )}

          <div
            style={{
              display: "inline-flex",
              background: "#111115",
              border: "1px solid #1f2937",
              borderRadius: "8px",
              padding: "3px",
            }}
          >
            <button
              type="button"
              onClick={() => setTimeframeFilter("all")}
              className="tj-focus-visible"
              style={{
                padding: "6px 14px",
                borderRadius: "6px",
                border: "none",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                background: timeframeFilter === "all" ? "#4f46e5" : "transparent",
                color: timeframeFilter === "all" ? "#fff" : "#9ca3af",
                transition: "all 0.12s ease",
              }}
            >
              All-Time History
            </button>
            <button
              type="button"
              onClick={() => setTimeframeFilter("7d")}
              className="tj-focus-visible"
              style={{
                padding: "6px 14px",
                borderRadius: "6px",
                border: "none",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                background: timeframeFilter === "7d" ? "#4f46e5" : "transparent",
                color: timeframeFilter === "7d" ? "#fff" : "#9ca3af",
                transition: "all 0.12s ease",
              }}
            >
              Last 7 Days
            </button>
          </div>
        </div>
      </div>

      {/* Backfill notification banner */}
      {backfillStatusMessage && (
        <div
          style={{
            padding: "10px 16px",
            marginBottom: "16px",
            borderRadius: "8px",
            background: "rgba(99, 102, 241, 0.14)",
            border: "1px solid rgba(99, 102, 241, 0.35)",
            color: "#c7d2fe",
            fontSize: "12.5px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span>{backfillStatusMessage}</span>
          <button
            onClick={() => setBackfillStatusMessage(null)}
            style={{ background: "none", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: "14px" }}
          >
            ✕
          </button>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. REMEMBER THIS - Continuous Reminder System */}
      {/* ------------------------------------------------------------- */}
      <div
        className="tj-card"
        style={{
          background: "linear-gradient(135deg, #18151f 0%, #111116 100%)",
          border: "1px solid #372f4f",
          borderRadius: "12px",
          padding: "18px 22px",
          marginBottom: "20px",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "14px",
            flexWrap: "wrap",
          }}
        >
          <div
            style={{
              fontSize: "24px",
              lineHeight: 1,
              padding: "8px",
              borderRadius: "8px",
              background: "rgba(245, 158, 11, 0.12)",
              border: "1px solid rgba(245, 158, 11, 0.25)",
            }}
          >
            ⚠️
          </div>

          <div style={{ flex: "1 1 300px" }}>
            <div
              style={{
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#f59e0b",
                marginBottom: "4px",
              }}
            >
              Remember This Before Your Next Trade
            </div>

            {repeatedMistakesData.topReminder ? (
              <div>
                <div style={{ fontSize: "15px", fontWeight: 700, color: "#fff", marginBottom: "4px" }}>
                  Most repeated mistake:{" "}
                  <span style={{ color: "#f87171" }}>
                    {repeatedMistakesData.topReminder.mistakeName}
                  </span>{" "}
                  <span
                    style={{
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#9ca3af",
                      marginLeft: "6px",
                    }}
                  >
                    ({repeatedMistakesData.topReminder.count}{" "}
                    {repeatedMistakesData.topReminder.count === 1 ? "occurrence" : "occurrences"})
                  </span>
                </div>
                <p
                  style={{
                    fontSize: "13.5px",
                    color: "#e5e7eb",
                    margin: 0,
                    lineHeight: 1.5,
                  }}
                >
                  👉 {repeatedMistakesData.topReminder.reminder}
                </p>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: "15px", fontWeight: 600, color: "#e5e7eb" }}>
                  Maintain your edge & strict plan discipline
                </div>
                <p style={{ fontSize: "13px", color: "#9ca3af", margin: "2px 0 0", lineHeight: 1.5 }}>
                  No repeated mistakes detected in this window. Stick to your risk parameters and wait for valid confirmation.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 3. Review Summary Metrics */}
      {/* ------------------------------------------------------------- */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: "10px",
          marginBottom: "20px",
        }}
      >
        <div
          className="tj-card"
          style={{ padding: "12px 14px", background: "#101014", border: "1px solid #1f2937" }}
        >
          <div style={{ fontSize: "11px", color: "#9ca3af" }}>Reflections</div>
          <div className="tj-mono" style={{ fontSize: "18px", fontWeight: 700, color: "#fff" }}>
            {summaryStats.total}
          </div>
          <div style={{ fontSize: "10.5px", color: "#6b7280" }}>
            {timeframeFilter === "7d" ? "Past 7 days" : "All-time"}
          </div>
        </div>

        <div
          className="tj-card"
          style={{ padding: "12px 14px", background: "#101014", border: "1px solid #1f2937" }}
        >
          <div style={{ fontSize: "11px", color: "#f87171" }}>Mistakes</div>
          <div className="tj-mono" style={{ fontSize: "18px", fontWeight: 700, color: "#f87171" }}>
            {summaryStats.mistakes}
          </div>
          <div style={{ fontSize: "10.5px", color: "#6b7280" }}>Identified errors</div>
        </div>

        <div
          className="tj-card"
          style={{ padding: "12px 14px", background: "#101014", border: "1px solid #1f2937" }}
        >
          <div style={{ fontSize: "11px", color: "#fbbf24" }}>Lessons</div>
          <div className="tj-mono" style={{ fontSize: "18px", fontWeight: 700, color: "#fbbf24" }}>
            {summaryStats.lessons}
          </div>
          <div style={{ fontSize: "10.5px", color: "#6b7280" }}>Market principles</div>
        </div>

        <div
          className="tj-card"
          style={{ padding: "12px 14px", background: "#101014", border: "1px solid #1f2937" }}
        >
          <div style={{ fontSize: "11px", color: "#10b981" }}>Good Decisions</div>
          <div className="tj-mono" style={{ fontSize: "18px", fontWeight: 700, color: "#10b981" }}>
            {summaryStats.goodTrades}
          </div>
          <div style={{ fontSize: "10.5px", color: "#6b7280" }}>Disciplined setups</div>
        </div>

        <div
          className="tj-card"
          style={{ padding: "12px 14px", background: "#101014", border: "1px solid #1f2937" }}
        >
          <div style={{ fontSize: "11px", color: "#c084fc" }}>Gratitude</div>
          <div className="tj-mono" style={{ fontSize: "18px", fontWeight: 700, color: "#c084fc" }}>
            {summaryStats.gratitude}
          </div>
          <div style={{ fontSize: "10.5px", color: "#6b7280" }}>Positive anchors</div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 4. Quick Reflection Composer */}
      {/* ------------------------------------------------------------- */}
      <div
        className="tj-card"
        style={{
          background: "#121217",
          border: "1px solid #262c3b",
          borderRadius: "12px",
          padding: "18px 20px",
          marginBottom: "24px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "12px",
            flexWrap: "wrap",
            gap: "8px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "16px" }}>✍️</span>
            <h3
              className="tj-display"
              style={{ fontSize: "15px", margin: 0, fontWeight: 700, color: "#fff" }}
            >
              Write Reflection
            </h3>
            <span style={{ fontSize: "12px", color: "#9ca3af" }}>
              (Automatic category & mistake detection)
            </span>
          </div>

          {liveClassification && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  padding: "3px 8px",
                  borderRadius: "6px",
                  background: CATEGORY_META[liveClassification.category].bg,
                  border: `1px solid ${CATEGORY_META[liveClassification.category].border}`,
                  color: CATEGORY_META[liveClassification.category].color,
                }}
              >
                {CATEGORY_META[liveClassification.category].icon} Auto-Detected:{" "}
                {CATEGORY_META[liveClassification.category].label} · {liveClassification.themeTag}
              </span>
            </div>
          )}
        </div>

        <form onSubmit={handleCreateSubmit}>
          <textarea
            className="tj-input"
            rows={3}
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder='Write what happened, what you learned, or how you felt... (e.g. "Entered too early without 5m confirmation", "Grateful that I followed the plan and respected my SL", "Today I learned that news sweeps both sides first")'
            style={{
              resize: "vertical",
              fontSize: "13.5px",
              lineHeight: 1.6,
              padding: "10px 12px",
              marginBottom: "12px",
            }}
            required
          />

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "10px",
            }}
          >
            {/* Trade Connection Dropdown */}
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "12px", color: "#9ca3af" }}>Link to trade:</span>
              <select
                className="tj-input"
                style={{ width: "auto", minWidth: "200px", padding: "6px 10px", fontSize: "12.5px" }}
                value={selectedTradeId}
                onChange={(e) => setSelectedTradeId(e.target.value)}
              >
                <option value="">No linked trade (General reflection)</option>
                {trades.slice(0, 20).map((t, idx) => (
                  <option key={t.id} value={t.id}>
                    {t.symbol} · {t.direction.toUpperCase()} · {t.date} ·{" "}
                    {t.pnl != null ? fmtMoney(t.pnl) : "Trade #" + (idx + 1)}
                  </option>
                ))}
              </select>

              {/* Optional Category Override */}
              <select
                className="tj-input"
                style={{ width: "auto", padding: "6px 10px", fontSize: "12.5px" }}
                value={manualCategoryOverride}
                onChange={(e) =>
                  setManualCategoryOverride(e.target.value as ReflectionCategory | "AUTO")
                }
                title="Classification is automatic, but you can override if desired"
              >
                <option value="AUTO">Auto-classify (AI Engine)</option>
                <option value="MISTAKE">Force Category: Mistake</option>
                <option value="LESSON">Force Category: Lesson</option>
                <option value="GOOD_TRADE">Force Category: Good Trade</option>
                <option value="GRATITUDE">Force Category: Gratitude</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={!newText.trim()}
              className="tj-btn tj-btn-primary tj-focus-visible"
              style={{ padding: "8px 18px", opacity: newText.trim() ? 1 : 0.5 }}
            >
              Save Reflection
            </button>
          </div>
        </form>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 5. Analysis & Synthesis Grid: Mistakes vs. Lessons & Positives */}
      {/* ------------------------------------------------------------- */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        {/* Left Column: Most Repeated Mistakes & Recent Mistakes */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Most Repeated Mistakes */}
          <div
            className="tj-card"
            style={{
              background: "#101014",
              border: "1px solid #23222e",
              borderRadius: "10px",
              padding: "16px 18px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
              }}
            >
              <h3
                className="tj-display"
                style={{
                  fontSize: "14px",
                  margin: 0,
                  fontWeight: 700,
                  color: "#f87171",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span>🔁</span> Most Repeated Mistakes
              </h3>
              <span style={{ fontSize: "11px", color: "#9ca3af" }}>
                Semantic pattern clustering
              </span>
            </div>

            {repeatedMistakesData.mostRepeated.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {repeatedMistakesData.mostRepeated.slice(0, 4).map((m, idx) => (
                  <div
                    key={m.theme}
                    style={{
                      background: "#15151c",
                      border: "1px solid #272733",
                      borderRadius: "8px",
                      padding: "10px 12px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "baseline",
                        marginBottom: "4px",
                      }}
                    >
                      <span style={{ fontSize: "13.5px", fontWeight: 600, color: "#fff" }}>
                        {idx + 1}. {m.theme}
                      </span>
                      <span
                        className="tj-mono"
                        style={{
                          fontSize: "11.5px",
                          fontWeight: 700,
                          color: "#f87171",
                          background: "rgba(248, 113, 113, 0.12)",
                          padding: "2px 7px",
                          borderRadius: "4px",
                        }}
                      >
                        {m.count} {m.count === 1 ? "time" : "times"}
                      </span>
                    </div>

                    <p
                      style={{
                        fontSize: "12px",
                        color: "#9ca3af",
                        margin: "0 0 6px",
                        lineHeight: 1.4,
                      }}
                    >
                      💡 {m.reminder}
                    </p>

                    {m.examples.length > 0 && (
                      <div
                        style={{
                          fontSize: "11.5px",
                          color: "#6b7280",
                          fontStyle: "italic",
                          borderTop: "1px dashed #202028",
                          paddingTop: "4px",
                        }}
                      >
                        "{m.examples[0]}"
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: "12.5px", color: "#6b7280", margin: 0, fontStyle: "italic" }}>
                No repeated mistakes logged yet. Good job keeping errors non-recurring!
              </p>
            )}
          </div>

          {/* Recent Mistakes */}
          <div
            className="tj-card"
            style={{
              background: "#101014",
              border: "1px solid #1f2937",
              borderRadius: "10px",
              padding: "16px 18px",
            }}
          >
            <h3
              className="tj-display"
              style={{
                fontSize: "14px",
                margin: "0 0 10px",
                fontWeight: 700,
                color: "#e5e7eb",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <span>🕒</span> Recent Mistakes
            </h3>

            {repeatedMistakesData.recentMistakes.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {repeatedMistakesData.recentMistakes.slice(0, 3).map((m) => (
                  <div
                    key={m.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "12.5px",
                      background: "#131317",
                      padding: "8px 10px",
                      borderRadius: "6px",
                      border: "1px solid #1c1c22",
                    }}
                  >
                    <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginRight: "8px" }}>
                      <span style={{ color: "#f87171", fontWeight: 600 }}>[{m.themeTag}]</span>{" "}
                      <span style={{ color: "#d1d5db" }}>{m.text}</span>
                    </div>
                    <span className="tj-mono" style={{ fontSize: "11px", color: "#6b7280", flexShrink: 0 }}>
                      {fmtDateDisplay(m.date)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: "12.5px", color: "#6b7280", margin: 0, fontStyle: "italic" }}>
                No recent mistakes recorded.
              </p>
            )}
          </div>
        </div>

        {/* Right Column: Key Lessons & What I'm Doing Right */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Key Lessons */}
          <div
            className="tj-card"
            style={{
              background: "#101014",
              border: "1px solid #23222e",
              borderRadius: "10px",
              padding: "16px 18px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
              }}
            >
              <h3
                className="tj-display"
                style={{
                  fontSize: "14px",
                  margin: 0,
                  fontWeight: 700,
                  color: "#fbbf24",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span>💡</span> My Key Lessons
              </h3>
              <span style={{ fontSize: "11px", color: "#9ca3af" }}>
                Faithful to your words
              </span>
            </div>

            {keyLessons.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {keyLessons.slice(0, 4).map((k) => (
                  <div
                    key={k.theme}
                    style={{
                      background: "#15151c",
                      border: "1px solid #272733",
                      borderRadius: "8px",
                      padding: "10px 12px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "13px",
                        fontWeight: 600,
                        color: "#fff",
                        marginBottom: "3px",
                      }}
                    >
                      <span>{k.theme}</span>
                      <span className="tj-mono" style={{ fontSize: "11px", color: "#fbbf24" }}>
                        {k.count} {k.count === 1 ? "entry" : "entries"}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: "12px",
                        color: "#9ca3af",
                        lineHeight: 1.45,
                        fontStyle: "italic",
                      }}
                    >
                      "{k.representativeText}"
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: "12.5px", color: "#6b7280", margin: 0, fontStyle: "italic" }}>
                No lessons logged yet. Write what the market taught you after your next trade!
              </p>
            )}
          </div>

          {/* What I'm Doing Right (Positive Reinforcement) */}
          <div
            className="tj-card"
            style={{
              background: "#101014",
              border: "1px solid #1f2937",
              borderRadius: "10px",
              padding: "16px 18px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
              }}
            >
              <h3
                className="tj-display"
                style={{
                  fontSize: "14px",
                  margin: 0,
                  fontWeight: 700,
                  color: "#10b981",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span>🎯</span> What I’m Doing Right
              </h3>
              <span style={{ fontSize: "11px", color: "#9ca3af" }}>
                Positive reinforcement
              </span>
            </div>

            {positiveBehaviors.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {positiveBehaviors.slice(0, 4).map((p) => (
                  <div
                    key={p.theme}
                    style={{
                      background: "#131815",
                      border: "1px solid #1d2e24",
                      borderRadius: "8px",
                      padding: "8px 12px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: "13px", fontWeight: 600, color: "#e5e7eb" }}>
                        ✓ {p.theme}
                      </div>
                      {p.examples.length > 0 && (
                        <div style={{ fontSize: "11.5px", color: "#9ca3af", fontStyle: "italic" }}>
                          "{p.examples[0]}"
                        </div>
                      )}
                    </div>
                    <span
                      className="tj-mono"
                      style={{
                        fontSize: "11.5px",
                        fontWeight: 700,
                        color: "#10b981",
                        background: "rgba(16, 185, 129, 0.12)",
                        padding: "2px 7px",
                        borderRadius: "4px",
                        flexShrink: 0,
                      }}
                    >
                      {p.count} {p.count === 1 ? "win" : "times"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: "12.5px", color: "#6b7280", margin: 0, fontStyle: "italic" }}>
                Celebrate your good execution and patience to build positive momentum.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 6. Full Journal Timeline */}
      {/* ------------------------------------------------------------- */}
      <div
        className="tj-card"
        style={{
          background: "#101014",
          border: "1px solid #1f2937",
          borderRadius: "12px",
          padding: "20px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "18px",
            borderBottom: "1px solid #1f2937",
            paddingBottom: "14px",
          }}
        >
          <div>
            <h3
              className="tj-display"
              style={{ fontSize: "16px", margin: 0, fontWeight: 700, color: "#fff" }}
            >
              Full Journal Timeline
            </h3>
            <span style={{ fontSize: "12px", color: "#9ca3af" }}>
              Personal diary of reflections, trades, and insights
            </span>
          </div>

          {/* Search bar */}
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: "1 1 220px", maxWidth: "340px" }}>
            <input
              type="text"
              className="tj-input"
              placeholder="Search thoughts, mistakes, lessons..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ fontSize: "12.5px", padding: "6px 10px" }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="tj-focus-visible"
                style={{
                  background: "none",
                  border: "none",
                  color: "#9ca3af",
                  cursor: "pointer",
                  fontSize: "12px",
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          style={{
            display: "flex",
            gap: "8px",
            flexWrap: "wrap",
            marginBottom: "12px",
          }}
        >
          {(
            [
              { id: "ALL", label: "All", count: activeTimeframeReflections.length },
              {
                id: "MISTAKE",
                label: "Mistakes",
                count: activeTimeframeReflections.filter((r) => r.category === "MISTAKE").length,
              },
              {
                id: "LESSON",
                label: "Lessons",
                count: activeTimeframeReflections.filter((r) => r.category === "LESSON").length,
              },
              {
                id: "GOOD_TRADE",
                label: "Good Trades",
                count: activeTimeframeReflections.filter((r) => r.category === "GOOD_TRADE").length,
              },
              {
                id: "GRATITUDE",
                label: "Gratitude",
                count: activeTimeframeReflections.filter((r) => r.category === "GRATITUDE").length,
              },
            ] as const
          ).map((tab) => {
            const isActive = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className="tj-focus-visible"
                style={{
                  padding: "6px 12px",
                  borderRadius: "7px",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  border: isActive ? "1px solid #4f46e5" : "1px solid #282e3b",
                  background: isActive ? "rgba(79, 70, 229, 0.18)" : "#131318",
                  color: isActive ? "#fff" : "#9ca3af",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  transition: "all 0.12s ease",
                }}
              >
                <span>{tab.label}</span>
                <span
                  className="tj-mono"
                  style={{
                    fontSize: "11px",
                    background: isActive ? "#4f46e5" : "#1f242d",
                    color: isActive ? "#fff" : "#9ca3af",
                    padding: "1px 5px",
                    borderRadius: "4px",
                  }}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Source Filter Tabs: All vs Historical Backfill vs Direct Reflections */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            flexWrap: "wrap",
            marginBottom: "20px",
            padding: "6px 12px",
            background: "#101015",
            borderRadius: "7px",
            border: "1px solid #1f2430",
          }}
        >
          <span style={{ fontSize: "11.5px", color: "#6b7280", fontWeight: 600, marginRight: "4px" }}>Source Filter:</span>
          {(
            [
              { id: "ALL", label: "All Entries", count: activeTimeframeReflections.length },
              {
                id: "HISTORICAL",
                label: "🏛️ Historical Log",
                count: activeTimeframeReflections.filter((r) => r.isHistoricalBackfill).length,
              },
              {
                id: "FUTURE",
                label: "✍️ Direct Reflections",
                count: activeTimeframeReflections.filter((r) => !r.isHistoricalBackfill).length,
              },
            ] as const
          ).map((sTab) => {
            const isActive = sourceFilter === sTab.id;
            return (
              <button
                key={sTab.id}
                type="button"
                onClick={() => setSourceFilter(sTab.id)}
                className="tj-focus-visible"
                style={{
                  padding: "4px 10px",
                  borderRadius: "5px",
                  fontSize: "11.5px",
                  fontWeight: 600,
                  border: isActive ? "1px solid #4f46e5" : "1px solid transparent",
                  background: isActive ? "rgba(79, 70, 229, 0.22)" : "transparent",
                  color: isActive ? "#fff" : "#9ca3af",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  transition: "all 0.12s ease",
                }}
              >
                <span>{sTab.label}</span>
                <span
                  className="tj-mono"
                  style={{
                    fontSize: "10.5px",
                    background: isActive ? "#4f46e5" : "#1a1f29",
                    color: isActive ? "#fff" : "#9ca3af",
                    padding: "1px 5px",
                    borderRadius: "4px",
                  }}
                >
                  {sTab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Timeline Entries List with Generous Spacing */}
        {timelineEntries.length > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            {timelineEntries.map((entry) => {
              const meta = CATEGORY_META[entry.category] || CATEGORY_META.LESSON;
              return (
                <div
                  key={entry.id}
                  style={{
                    background: "#131318",
                    border: "1px solid #1f2430",
                    borderRadius: "10px",
                    padding: "18px 20px",
                    transition: "border-color 0.15s ease",
                  }}
                >
                  {/* Top Bar: Category badge, theme tag, date/time, actions */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      flexWrap: "wrap",
                      gap: "8px",
                      marginBottom: "12px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      {/* Category Badge */}
                      <span
                        style={{
                          fontSize: "11.5px",
                          fontWeight: 700,
                          padding: "3px 9px",
                          borderRadius: "6px",
                          background: meta.bg,
                          border: `1px solid ${meta.border}`,
                          color: meta.color,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        {meta.icon} {meta.label}
                      </span>

                      {/* Theme Tag */}
                      <span
                        style={{
                          fontSize: "11.5px",
                          fontWeight: 600,
                          color: "#d1d5db",
                          background: "#1c1c24",
                          padding: "3px 8px",
                          borderRadius: "5px",
                          border: "1px solid #282834",
                        }}
                      >
                        {entry.themeTag}
                      </span>

                      {/* Historical Backfill Origin Badge */}
                      {entry.isHistoricalBackfill && (
                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: 600,
                            padding: "3px 8px",
                            borderRadius: "5px",
                            background: "rgba(129, 140, 248, 0.14)",
                            border: "1px solid rgba(129, 140, 248, 0.3)",
                            color: "#a5b4fc",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                          title="Extracted from your saved historical trade record"
                        >
                          <span>🏛️</span> Historical Trade
                        </span>
                      )}

                      {/* Trade Connection Badge */}
                      {entry.tradeReference && (
                        <button
                          type="button"
                          onClick={() => onNavigateToTrade?.(entry.tradeReference!.tradeId)}
                          title="Click to view original trade details in Trades log"
                          className="tj-focus-visible"
                          style={{
                            fontSize: "11.5px",
                            color: "#818cf8",
                            background: "rgba(99, 102, 241, 0.12)",
                            border: "1px solid rgba(99, 102, 241, 0.25)",
                            borderRadius: "5px",
                            padding: "3px 8px",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                          }}
                        >
                          <span>🔗</span>
                          <b>{entry.tradeReference.symbol}</b>
                          {entry.tradeReference.tradeNumber && ` · #${entry.tradeReference.tradeNumber}`}
                          {entry.tradeReference.pnl != null && (
                            <span
                              className="tj-mono"
                              style={{
                                color: entry.tradeReference.pnl >= 0 ? "#10b981" : "#f87171",
                              }}
                            >
                              ({fmtMoney(entry.tradeReference.pnl)})
                            </span>
                          )}
                        </button>
                      )}
                    </div>

                    {/* Date / Time and Edit / Delete */}
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span
                        className="tj-mono"
                        style={{ fontSize: "11.5px", color: "#6b7280" }}
                      >
                        {fmtDateDisplay(entry.date)} · {entry.time}
                      </span>

                      <button
                        type="button"
                        onClick={() => setEditingEntry(entry)}
                        title="Edit reflection"
                        className="tj-focus-visible"
                        style={{
                          background: "none",
                          border: "none",
                          color: "#9ca3af",
                          cursor: "pointer",
                          padding: "2px 4px",
                          fontSize: "12px",
                        }}
                      >
                        ✏️
                      </button>

                      <button
                        type="button"
                        onClick={() => setEntryToDelete(entry)}
                        title="Delete reflection"
                        className="tj-focus-visible"
                        style={{
                          background: "none",
                          border: "none",
                          color: "#f87171",
                          cursor: "pointer",
                          padding: "2px 4px",
                          fontSize: "12px",
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>

                  {/* Original Verbatim Reflection Text */}
                  <p
                    style={{
                      fontSize: "14.5px",
                      color: "#f3f4f6",
                      lineHeight: 1.65,
                      margin: 0,
                      whiteSpace: "pre-wrap",
                      letterSpacing: "0.01em",
                    }}
                  >
                    {entry.text}
                  </p>

                  {/* Actionable reminder if provided for mistake */}
                  {entry.actionableReminder && entry.category === "MISTAKE" && (
                    <div
                      style={{
                        marginTop: "12px",
                        background: "rgba(248, 113, 113, 0.08)",
                        border: "1px solid rgba(248, 113, 113, 0.2)",
                        borderRadius: "6px",
                        padding: "6px 10px",
                        fontSize: "12px",
                        color: "#fca5a5",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <span>💡</span> Reminder: {entry.actionableReminder}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div
            style={{
              textAlign: "center",
              padding: "40px 20px",
              color: "#6b7280",
              fontSize: "13.5px",
            }}
          >
            {searchQuery
              ? `No reflections found matching "${searchQuery}".`
              : "No reflections found in this category. Write your first reflection above!"}
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 7. Edit Reflection Modal */}
      {/* ------------------------------------------------------------- */}
      {editingEntry && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            backgroundColor: "rgba(0, 0, 0, 0.8)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setEditingEntry(null)}
        >
          <div
            style={{
              backgroundColor: "#111116",
              border: "1px solid #282f3e",
              borderRadius: "12px",
              padding: "22px 24px",
              maxWidth: "520px",
              width: "100%",
              boxShadow: "0 20px 40px rgba(0,0,0,0.6)",
              color: "#e5e7eb",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "16px",
                borderBottom: "1px solid #1f2937",
                paddingBottom: "12px",
              }}
            >
              <h3
                className="tj-display"
                style={{ fontSize: "16px", margin: 0, color: "#fff", fontWeight: 700 }}
              >
                Edit Reflection
              </h3>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                style={{
                  background: "none",
                  border: "none",
                  color: "#9ca3af",
                  cursor: "pointer",
                  fontSize: "16px",
                }}
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateReflection(editingEntry);
                setEditingEntry(null);
              }}
            >
              <div style={{ marginBottom: "14px" }}>
                <label className="tj-label">Reflection Text</label>
                <textarea
                  className="tj-input"
                  rows={4}
                  value={editingEntry.text}
                  onChange={(e) => {
                    const text = e.target.value;
                    const autoRes = classifyReflection(text);
                    setEditingEntry({
                      ...editingEntry,
                      text,
                      themeTag: autoRes.themeTag,
                      actionableReminder: autoRes.actionableReminder,
                    });
                  }}
                  style={{ resize: "vertical", fontSize: "13.5px", lineHeight: 1.6 }}
                  required
                />
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "12px",
                  marginBottom: "16px",
                }}
              >
                <div>
                  <label className="tj-label">Category</label>
                  <select
                    className="tj-input"
                    value={editingEntry.category}
                    onChange={(e) =>
                      setEditingEntry({
                        ...editingEntry,
                        category: e.target.value as ReflectionCategory,
                      })
                    }
                  >
                    <option value="MISTAKE">Mistake</option>
                    <option value="LESSON">Lesson</option>
                    <option value="GOOD_TRADE">Good Trade / Win</option>
                    <option value="GRATITUDE">Gratitude</option>
                  </select>
                </div>

                <div>
                  <label className="tj-label">Theme / Tag</label>
                  <input
                    type="text"
                    className="tj-input"
                    value={editingEntry.themeTag}
                    onChange={(e) =>
                      setEditingEntry({ ...editingEntry, themeTag: e.target.value })
                    }
                  />
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "12px",
                  marginBottom: "20px",
                }}
              >
                <div>
                  <label className="tj-label">Date</label>
                  <input
                    type="date"
                    className="tj-input"
                    value={editingEntry.date}
                    onChange={(e) =>
                      setEditingEntry({ ...editingEntry, date: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className="tj-label">Linked Trade</label>
                  <select
                    className="tj-input"
                    value={editingEntry.tradeId || ""}
                    onChange={(e) => {
                      const tId = e.target.value;
                      const linked = trades.find((t) => t.id === tId);
                      setEditingEntry({
                        ...editingEntry,
                        tradeId: tId || undefined,
                        tradeReference: linked
                          ? {
                              tradeId: linked.id,
                              symbol: linked.symbol,
                              date: linked.date,
                              direction: linked.direction,
                              pnl: linked.pnl,
                              r: linked.r,
                            }
                          : undefined,
                      });
                    }}
                  >
                    <option value="">None (Unlinked)</option>
                    {trades.map((t, idx) => (
                      <option key={t.id} value={t.id}>
                        {t.symbol} · {t.date} · {t.direction} (Trade #{idx + 1})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button
                  type="button"
                  onClick={() => setEditingEntry(null)}
                  className="tj-btn tj-btn-ghost tj-focus-visible"
                >
                  Cancel
                </button>
                <button type="submit" className="tj-btn tj-btn-primary tj-focus-visible">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 8. Delete Confirmation Modal */}
      {/* ------------------------------------------------------------- */}
      {entryToDelete && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            backgroundColor: "rgba(0, 0, 0, 0.8)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setEntryToDelete(null)}
        >
          <div
            style={{
              backgroundColor: "#131317",
              border: "1px solid rgba(248, 113, 113, 0.3)",
              borderRadius: "12px",
              padding: "22px 24px",
              maxWidth: "460px",
              width: "100%",
              boxShadow: "0 20px 40px rgba(0,0,0,0.6)",
              color: "#e5e7eb",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
              <span style={{ fontSize: "20px" }}>🗑️</span>
              <h3
                className="tj-display"
                style={{ fontSize: "16px", margin: 0, color: "#fff", fontWeight: 700 }}
              >
                Delete Reflection
              </h3>
            </div>

            <p style={{ fontSize: "13px", color: "#d1d5db", lineHeight: 1.5, marginBottom: "16px" }}>
              Are you sure you want to delete this reflection? This will remove it from your timeline and update your repeated mistake frequency metrics.
            </p>

            <div
              style={{
                fontSize: "12px",
                color: "#9ca3af",
                background: "#0c0c0f",
                padding: "10px 12px",
                borderRadius: "6px",
                border: "1px solid #1a1a22",
                marginBottom: "20px",
                fontStyle: "italic",
              }}
            >
              "{entryToDelete.text}"
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <button
                type="button"
                onClick={() => setEntryToDelete(null)}
                className="tj-btn tj-btn-ghost tj-focus-visible"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteReflection(entryToDelete.id);
                  setEntryToDelete(null);
                }}
                className="tj-btn tj-focus-visible"
                style={{
                  background: "#dc2626",
                  color: "#fff",
                  border: "none",
                  padding: "8px 16px",
                  borderRadius: "6px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
