import React from "react";

interface PhasePassedModalProps {
  isOpen: boolean;
  phaseName: string; // e.g. "Evaluation" or "Verification"
  nextPhaseName: string; // e.g. "Verification" or "Funded"
  onClose: () => void;
}

export function PhasePassedModal({
  isOpen,
  phaseName,
  nextPhaseName,
  onClose,
}: PhasePassedModalProps) {
  if (!isOpen) return null;

  const isEvaluation = phaseName === "Evaluation";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0, 0, 0, 0.82)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
        padding: "16px",
      }}
      onClick={onClose}
    >
      <div
        className="tj-card"
        style={{
          maxWidth: "480px",
          width: "100%",
          background: "#111116",
          border: "1px solid #374151",
          borderRadius: "16px",
          padding: "32px 28px",
          textAlign: "center",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.75)",
          position: "relative",
          animation: "scaleIn 0.2s ease-out",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Glow accent */}
        <div
          style={{
            fontSize: "48px",
            marginBottom: "12px",
            lineHeight: 1,
          }}
        >
          {isEvaluation ? "🔥" : "🎉"}
        </div>

        <h2
          className="tj-display"
          style={{
            fontSize: "24px",
            fontWeight: 800,
            color: "#ffffff",
            margin: "0 0 4px",
            letterSpacing: "-0.02em",
          }}
        >
          {isEvaluation ? "Evaluation Passed!" : "Verification Passed!"}
        </h2>

        <div
          style={{
            fontSize: "16px",
            fontWeight: 600,
            color: isEvaluation ? "#818cf8" : "#34d399",
            marginBottom: "20px",
          }}
        >
          Welcome to {nextPhaseName}.
        </div>

        {/* Motivating Quote Box */}
        <div
          style={{
            background: "#09090c",
            border: "1px solid #1f2937",
            borderRadius: "10px",
            padding: "16px",
            marginBottom: "22px",
            textAlign: "center",
          }}
        >
          <p
            style={{
              fontSize: "14.5px",
              fontStyle: "italic",
              color: "#e5e7eb",
              margin: 0,
              lineHeight: 1.5,
            }}
          >
            {isEvaluation
              ? "“The goal isn’t to trade more. It’s to trade better.”"
              : "“Patience and discipline pave the path to mastery.”"}
          </p>
        </div>

        <p
          style={{
            fontSize: "12.5px",
            color: "#9ca3af",
            margin: "0 0 24px",
            lineHeight: 1.5,
          }}
        >
          {isEvaluation
            ? "Your Evaluation performance and trades have been archived in Phase History. Verification is now active with a fresh 5% target and 0 trading days."
            : "Your Verification performance has been saved. You have successfully achieved the profit target!"}
        </p>

        <button
          onClick={onClose}
          className="tj-btn tj-btn-primary tj-focus-visible"
          style={{
            width: "100%",
            justifyContent: "center",
            padding: "12px 20px",
            fontSize: "14px",
            fontWeight: 600,
            borderRadius: "8px",
            background: "#4f46e5",
          }}
        >
          Continue to {nextPhaseName} →
        </button>
      </div>
    </div>
  );
}

interface PhaseBreachedBannerProps {
  onStartNewEvaluation: () => void;
  breachReason?: string;
}

export function PhaseBreachedBanner({
  onStartNewEvaluation,
  breachReason,
}: PhaseBreachedBannerProps) {
  return (
    <div
      style={{
        background: "linear-gradient(180deg, rgba(239, 68, 68, 0.12) 0%, rgba(17, 17, 22, 0.95) 100%)",
        border: "1px solid rgba(239, 68, 68, 0.35)",
        borderRadius: "14px",
        padding: "24px 22px",
        marginBottom: "22px",
        boxShadow: "0 10px 25px -5px rgba(239, 68, 68, 0.1)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "18px",
        }}
      >
        <div style={{ flex: "1 1 340px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "8px",
            }}
          >
            <span style={{ fontSize: "20px" }}>🚨</span>
            <h3
              className="tj-display"
              style={{
                fontSize: "18px",
                fontWeight: 800,
                color: "#f87171",
                margin: 0,
              }}
            >
              Account Breached
            </h3>
            {breachReason && (
              <span
                style={{
                  fontSize: "11px",
                  padding: "2px 8px",
                  borderRadius: "4px",
                  background: "rgba(248, 113, 113, 0.2)",
                  color: "#fca5a5",
                }}
              >
                {breachReason}
              </span>
            )}
          </div>

          <blockquote
            style={{
              margin: "0 0 8px 0",
              fontSize: "14px",
              fontStyle: "italic",
              color: "#f3f4f6",
              fontWeight: 500,
            }}
          >
            “One bad chapter doesn’t define the whole story.”
          </blockquote>

          <p
            style={{
              margin: "0 0 10px 0",
              fontSize: "13px",
              fontWeight: 600,
              color: "#fb923c",
            }}
          >
            “Losses are data. Mistakes are tuition. Reset. Refocus. Execute.”
          </p>

          <p
            style={{
              margin: 0,
              fontSize: "12px",
              color: "#9ca3af",
            }}
          >
            All trades and statistics from this breached phase are securely preserved in Phase History. No data is lost.
          </p>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            alignSelf: "center",
          }}
        >
          <button
            onClick={onStartNewEvaluation}
            className="tj-btn tj-focus-visible"
            style={{
              background: "#ef4444",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: "13.5px",
              padding: "10px 20px",
              borderRadius: "8px",
              border: "none",
              cursor: "pointer",
              boxShadow: "0 4px 12px rgba(239, 68, 68, 0.3)",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>🔄</span> Start New Evaluation
          </button>
        </div>
      </div>
    </div>
  );
}
