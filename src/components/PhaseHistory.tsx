import React, { useState } from "react";
import { PhaseRecord, Trade } from "../types";

interface PhaseHistoryProps {
  phases: PhaseRecord[];
  activePhaseId?: string;
  trades: Trade[];
  accountStartingBalance: number;
  onSelectPhaseFilter?: (phaseId: string | null) => void;
  selectedPhaseFilter?: string | null;
}

const fmtMoney = (n: number) =>
  (n < 0 ? "-" : "") +
  "$" +
  Math.abs(n).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const fmtDate = (d: string) => {
  if (!d) return "—";
  try {
    return new Date(d + "T00:00:00").toLocaleDateString(undefined, {
      month: "short",
      day: "2-digit",
      year: "2-digit",
    });
  } catch {
    return d;
  }
};

export function PhaseHistory({
  phases,
  activePhaseId,
  trades,
  accountStartingBalance,
  onSelectPhaseFilter,
  selectedPhaseFilter,
}: PhaseHistoryProps) {
  const [expandedPhaseId, setExpandedPhaseId] = useState<string | null>(null);

  if (!phases || phases.length === 0) return null;

  return (
    <div
      className="tj-card"
      style={{
        marginBottom: 20,
        background: "#101014",
        border: "1px solid #1f2937",
        borderRadius: "12px",
        padding: "18px 20px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          marginBottom: 16,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "16px" }}>📜</span>
            <h3
              className="tj-display"
              style={{ fontSize: "15px", margin: 0, fontWeight: 700, color: "#fff" }}
            >
              Phase History & Performance
            </h3>
            <span
              className="tj-badge"
              style={{
                background: "rgba(99, 102, 241, 0.15)",
                color: "#818cf8",
                fontSize: "11px",
              }}
            >
              {phases.length} {phases.length === 1 ? "Phase" : "Phases"} Tracked
            </span>
          </div>
          <p style={{ fontSize: "12px", color: "#9ca3af", margin: "3px 0 0 24px" }}>
            Preserved history across Evaluation, Verification, and Past Cycles.
          </p>
        </div>

        {selectedPhaseFilter && (
          <button
            onClick={() => onSelectPhaseFilter?.(null)}
            className="tj-btn tj-btn-ghost tj-focus-visible"
            style={{ fontSize: "11.5px", padding: "4px 10px", height: "auto" }}
          >
            ✕ Reset Phase Filter (Show All)
          </button>
        )}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "14px",
        }}
      >
        {phases.map((p, idx) => {
          const isCurrentActive = p.id === activePhaseId;
          const isSelectedForFilter = selectedPhaseFilter === p.id;
          const pTrades = trades.filter((t) => (t.phaseId ? t.phaseId === p.id : idx === 0));
          const pPnL = pTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
          const pWins = pTrades.filter((t) => (t.pnl || 0) > 0).length;
          const pLosses = pTrades.filter((t) => (t.pnl || 0) <= 0).length;
          const pWinRate = pTrades.length > 0 ? (pWins / pTrades.length) * 100 : 0;
          const pTradingDays = new Set(pTrades.map((t) => t.date)).size;
          const startBal = p.startingBalance || accountStartingBalance || 10000;
          const targetPct = p.profitTargetPct || (p.phaseType === "Verification" ? 5 : 8);
          const targetAmount = startBal * (targetPct / 100);
          const returnPct = startBal > 0 ? (pPnL / startBal) * 100 : 0;
          const progressPct = targetAmount > 0 ? Math.min(100, Math.max(0, (pPnL / targetAmount) * 100)) : 0;

          let statusBadgeBg = "rgba(99, 102, 241, 0.15)";
          let statusBadgeColor = "#818cf8";
          let statusText = "ACTIVE";

          if (p.status === "PASSED") {
            statusBadgeBg = "rgba(16, 185, 129, 0.15)";
            statusBadgeColor = "#10b981";
            statusText = "PASSED";
          } else if (p.status === "BREACHED") {
            statusBadgeBg = "rgba(248, 113, 113, 0.15)";
            statusBadgeColor = "#f87171";
            statusText = "BREACHED";
          }

          const cardBorderColor = isSelectedForFilter
            ? "#6366f1"
            : isCurrentActive
            ? "#374151"
            : "#1f2937";

          return (
            <div
              key={p.id}
              style={{
                background: isCurrentActive ? "#141419" : "#0d0d10",
                border: `1px solid ${cardBorderColor}`,
                borderRadius: "10px",
                padding: "14px 16px",
                position: "relative",
                transition: "all 0.15s ease",
              }}
            >
              {/* Header: Phase Name & Status */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "10px",
                }}
              >
                <div>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 600,
                      color: "#9ca3af",
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                    }}
                  >
                    Phase {idx + 1}
                  </span>
                  <div style={{ fontSize: "15px", fontWeight: 700, color: "#fff" }}>
                    {p.phaseType}
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 700,
                      padding: "3px 8px",
                      borderRadius: "6px",
                      background: statusBadgeBg,
                      color: statusBadgeColor,
                      letterSpacing: "0.03em",
                    }}
                  >
                    {statusText}
                  </span>
                </div>
              </div>

              {/* Progress / Status Bar */}
              {p.profitTargetPct != null && p.profitTargetPct > 0 && (
                <div style={{ marginBottom: "12px" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "11px",
                      color: "#9ca3af",
                      marginBottom: "4px",
                    }}
                  >
                    <span>
                      Target: {targetPct}% ({fmtMoney(targetAmount)})
                    </span>
                    <span className="tj-mono" style={{ color: pPnL >= 0 ? "#10b981" : "#f87171" }}>
                      {returnPct >= 0 ? "+" : ""}
                      {returnPct.toFixed(2)}% ({fmtMoney(pPnL)})
                    </span>
                  </div>
                  <div
                    style={{
                      height: "5px",
                      background: "#1f2937",
                      borderRadius: "3px",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${p.status === "PASSED" ? 100 : progressPct}%`,
                        height: "100%",
                        background:
                          p.status === "PASSED"
                            ? "#10b981"
                            : p.status === "BREACHED"
                            ? "#f87171"
                            : "#6366f1",
                        transition: "width 0.3s ease",
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Stats Metrics Grid */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr 1fr",
                  gap: "8px",
                  background: "#08080a",
                  padding: "10px",
                  borderRadius: "8px",
                  border: "1px solid #1a1a22",
                  marginBottom: "10px",
                }}
              >
                <div>
                  <div style={{ fontSize: "10.5px", color: "#6b7280" }}>Trades</div>
                  <div className="tj-mono" style={{ fontSize: "13px", fontWeight: 600, color: "#e5e7eb" }}>
                    {pTrades.length}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: "10.5px", color: "#6b7280" }}>Win Rate</div>
                  <div className="tj-mono" style={{ fontSize: "13px", fontWeight: 600, color: "#e5e7eb" }}>
                    {pTrades.length > 0 ? `${pWinRate.toFixed(1)}%` : "—"}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: "10.5px", color: "#6b7280" }}>Trading Days</div>
                  <div className="tj-mono" style={{ fontSize: "13px", fontWeight: 600, color: "#e5e7eb" }}>
                    {pTradingDays} {pTradingDays === 1 ? "day" : "days"}
                  </div>
                </div>
              </div>

              {/* Breach note if breached */}
              {p.status === "BREACHED" && p.breachReason && (
                <div
                  style={{
                    fontSize: "11px",
                    color: "#f87171",
                    background: "rgba(248, 113, 113, 0.1)",
                    border: "1px solid rgba(248, 113, 113, 0.2)",
                    borderRadius: "6px",
                    padding: "6px 8px",
                    marginBottom: "8px",
                  }}
                >
                  ⚠️ {p.breachReason}
                </div>
              )}

              {/* Date range footer */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: "11px",
                  color: "#6b7280",
                  marginTop: "8px",
                }}
              >
                <span>Started: {fmtDate(p.startDate)}</span>
                {onSelectPhaseFilter && (
                  <button
                    onClick={() =>
                      onSelectPhaseFilter(isSelectedForFilter ? null : p.id)
                    }
                    className="tj-focus-visible"
                    style={{
                      background: isSelectedForFilter ? "#4f46e5" : "transparent",
                      color: isSelectedForFilter ? "#fff" : "#9ca3af",
                      border: isSelectedForFilter ? "none" : "1px solid #374151",
                      borderRadius: "5px",
                      padding: "2px 8px",
                      fontSize: "11px",
                      cursor: "pointer",
                    }}
                  >
                    {isSelectedForFilter ? "✓ Viewing Trades" : "Filter Trades"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
