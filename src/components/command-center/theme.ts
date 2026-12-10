import { CommandCategory, IdeaCategory, PriorityLevel } from "../../types";

export type CommandThemeMode = "dark" | "light";

export interface CommandThemeTokens {
  mode: CommandThemeMode;
  canvas: string;
  surface: string;
  surfaceElevated: string;
  surfaceSubtle: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  muted: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentText: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  shadow: string;
  modalOverlay: string;
}

export const COMMAND_THEMES: Record<CommandThemeMode, CommandThemeTokens> = {
  dark: {
    mode: "dark",
    canvas: "#0a0a0c",
    surface: "#111115",
    surfaceElevated: "#18181f",
    surfaceSubtle: "#141419",
    border: "rgba(255, 255, 255, 0.08)",
    borderStrong: "rgba(255, 255, 255, 0.16)",
    text: "#f5f5f7",
    textSecondary: "#d1d5db",
    muted: "#9ca3af",
    accent: "#6366f1",
    accentHover: "#4f46e5",
    accentSoft: "rgba(99, 102, 241, 0.14)",
    accentText: "#a5b4fc",
    success: "#10b981",
    successSoft: "rgba(16, 185, 129, 0.14)",
    warning: "#f59e0b",
    warningSoft: "rgba(245, 158, 11, 0.14)",
    danger: "#f87171",
    dangerSoft: "rgba(248, 113, 113, 0.14)",
    shadow: "0 12px 32px rgba(0, 0, 0, 0.45)",
    modalOverlay: "rgba(0, 0, 0, 0.72)",
  },
  light: {
    mode: "light",
    canvas: "#f5f5f7",
    surface: "#ffffff",
    surfaceElevated: "#ffffff",
    surfaceSubtle: "#f0f0f5",
    border: "rgba(15, 23, 42, 0.09)",
    borderStrong: "rgba(15, 23, 42, 0.18)",
    text: "#1d1d1f",
    textSecondary: "#374151",
    muted: "#6e6e73",
    accent: "#0071e3",
    accentHover: "#0062c4",
    accentSoft: "rgba(0, 113, 227, 0.10)",
    accentText: "#0062c4",
    success: "#15803d",
    successSoft: "rgba(21, 128, 61, 0.10)",
    warning: "#b45309",
    warningSoft: "rgba(180, 83, 9, 0.10)",
    danger: "#dc2626",
    dangerSoft: "rgba(220, 38, 38, 0.10)",
    shadow: "0 10px 28px rgba(15, 23, 42, 0.08)",
    modalOverlay: "rgba(15, 23, 42, 0.42)",
  },
};

export function getCategoryColor(
  category: CommandCategory | IdeaCategory,
  mode: CommandThemeMode
): { dot: string; text: string; bg: string } {
  if (mode === "light") {
    switch (category) {
      case "Trading":
        return { dot: "#0071e3", text: "#005bb5", bg: "rgba(0, 113, 227, 0.10)" };
      case "Strategy":
        return { dot: "#4f46e5", text: "#4338ca", bg: "rgba(79, 70, 229, 0.10)" };
      case "Business":
        return { dot: "#7c3aed", text: "#6d28d9", bg: "rgba(124, 58, 237, 0.10)" };
      case "Finance":
        return { dot: "#15803d", text: "#166534", bg: "rgba(21, 128, 61, 0.10)" };
      case "Learning":
        return { dot: "#b45309", text: "#92400e", bg: "rgba(180, 83, 9, 0.10)" };
      case "Personal Development":
      case "Personal":
        return { dot: "#db2777", text: "#be185d", bg: "rgba(219, 39, 119, 0.10)" };
      case "Future Plan":
        return { dot: "#0284c7", text: "#0369a1", bg: "rgba(2, 132, 199, 0.10)" };
      default:
        return { dot: "#64748b", text: "#475569", bg: "rgba(100, 116, 139, 0.10)" };
    }
  }

  switch (category) {
    case "Trading":
      return { dot: "#38bdf8", text: "#7dd3fc", bg: "rgba(56, 189, 248, 0.13)" };
    case "Strategy":
      return { dot: "#818cf8", text: "#a5b4fc", bg: "rgba(129, 140, 248, 0.13)" };
    case "Business":
      return { dot: "#a78bfa", text: "#c4b5fd", bg: "rgba(167, 139, 250, 0.13)" };
    case "Finance":
      return { dot: "#34d399", text: "#6ee7b7", bg: "rgba(52, 211, 153, 0.13)" };
    case "Learning":
      return { dot: "#fbbf24", text: "#fcd34d", bg: "rgba(251, 191, 36, 0.13)" };
    case "Personal Development":
    case "Personal":
      return { dot: "#f472b6", text: "#f9a8d4", bg: "rgba(244, 114, 182, 0.13)" };
    case "Future Plan":
      return { dot: "#60a5fa", text: "#93c5fd", bg: "rgba(96, 165, 250, 0.13)" };
    default:
      return { dot: "#9ca3af", text: "#d1d5db", bg: "rgba(156, 163, 175, 0.13)" };
  }
}

export function getPriorityColor(priority: PriorityLevel, mode: CommandThemeMode): string {
  if (mode === "light") {
    if (priority === "High") return "#dc2626";
    if (priority === "Medium") return "#b45309";
    return "#475569";
  }
  if (priority === "High") return "#f87171";
  if (priority === "Medium") return "#fbbf24";
  return "#9ca3af";
}
