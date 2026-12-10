import React, { useState, useEffect, useCallback } from "react";
import {
  Calendar,
  LayoutDashboard,
  Layers,
  Lightbulb,
  Moon,
  Plus,
  Sun,
  TrendingUp,
  AlertCircle,
} from "lucide-react";
import {
  CalendarEventItem,
  CommandCenterData,
  CommandGoal,
  CommandTask,
  IdeaNote,
  MonthlyReview,
  PlanLevel,
  WeeklyReview,
} from "../../types";
import {
  EMPTY_COMMAND_CENTER_DATA,
  loadCommandCenterData,
  loadCommandCenterTheme,
  saveCommandCenterData,
  saveCommandCenterTheme,
} from "../../utils/commandCenterStorage";
import { COMMAND_THEMES, CommandThemeMode } from "./theme";
import { CommandDashboard, CommandSection } from "./CommandDashboard";
import { PlanningSystem } from "./PlanningSystem";
import { AppleCalendar } from "./AppleCalendar";
import { IdeaVault } from "./IdeaVault";
import { ProgressReviews } from "./ProgressReviews";
import { QuickCaptureModal, QuickCaptureTab } from "./QuickCaptureModal";

export const CommandCenter: React.FC = () => {
  const [data, setData] = useState<CommandCenterData>(EMPTY_COMMAND_CENTER_DATA);
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [themeMode, setThemeMode] = useState<CommandThemeMode>("dark");

  const [activeSection, setActiveSection] = useState<CommandSection>("dashboard");
  const [activePlanLevel, setActivePlanLevel] = useState<PlanLevel>("year");
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
  const [quickCaptureTab, setQuickCaptureTab] = useState<QuickCaptureTab>("task");

  // Load persisted Command Center data & theme preference
  useEffect(() => {
    const res = loadCommandCenterData();
    setData(res.data);
    setStorageError(res.error);
    setThemeMode(loadCommandCenterTheme());
    setLoaded(true);
  }, []);

  // Persist changes reliably whenever data updates after initial load
  useEffect(() => {
    if (!loaded) return;
    const err = saveCommandCenterData(data);
    if (err) setStorageError(err);
  }, [data, loaded]);

  // Persist theme preference
  useEffect(() => {
    if (!loaded) return;
    saveCommandCenterTheme(themeMode);
  }, [themeMode, loaded]);

  // Global Cmd/Ctrl + K shortcut inside Command Center for Quick Capture
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickCaptureOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const theme = COMMAND_THEMES[themeMode];

  const handleNavigateSection = useCallback(
    (section: CommandSection, planLevel?: PlanLevel) => {
      setActiveSection(section);
      if (planLevel) setActivePlanLevel(planLevel);
    },
    []
  );

  const handleOpenQuickCapture = useCallback((tab: QuickCaptureTab = "task") => {
    setQuickCaptureTab(tab);
    setQuickCaptureOpen(true);
  }, []);

  // CRUD Handlers (duplicate-safe upserts by ID)
  const handleUpdateVision = useCallback((visionStatement: string) => {
    setData((prev) => ({ ...prev, visionStatement }));
  }, []);

  const handleSaveGoal = useCallback((goal: CommandGoal) => {
    setData((prev) => {
      const exists = prev.goals.some((g) => g.id === goal.id);
      const goals = exists
        ? prev.goals.map((g) => (g.id === goal.id ? goal : g))
        : [goal, ...prev.goals];
      return { ...prev, goals };
    });
  }, []);

  const handleDeleteGoal = useCallback((goalId: string) => {
    setData((prev) => ({
      ...prev,
      goals: prev.goals
        .filter((g) => g.id !== goalId)
        .map((g) => (g.parentGoalId === goalId ? { ...g, parentGoalId: null } : g)),
      tasks: prev.tasks.map((t) =>
        t.parentGoalId === goalId ? { ...t, parentGoalId: null } : t
      ),
    }));
  }, []);

  const handleSaveTask = useCallback((task: CommandTask) => {
    setData((prev) => {
      const exists = prev.tasks.some((t) => t.id === task.id);
      const tasks = exists
        ? prev.tasks.map((t) => (t.id === task.id ? task : t))
        : [task, ...prev.tasks];
      return { ...prev, tasks };
    });
  }, []);

  const handleDeleteTask = useCallback((taskId: string) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  }, []);

  const handleToggleTask = useCallback((taskId: string) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? { ...t, completed: !t.completed, updatedAt: new Date().toISOString() }
          : t
      ),
    }));
  }, []);

  const handleSaveEvent = useCallback((event: CalendarEventItem) => {
    setData((prev) => {
      const exists = prev.events.some((e) => e.id === event.id);
      const events = exists
        ? prev.events.map((e) => (e.id === event.id ? event : e))
        : [event, ...prev.events];
      return { ...prev, events };
    });
  }, []);

  const handleDeleteEvent = useCallback((eventId: string) => {
    setData((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== eventId),
    }));
  }, []);

  const handleSaveIdea = useCallback((idea: IdeaNote) => {
    setData((prev) => {
      const exists = prev.ideas.some((i) => i.id === idea.id);
      const ideas = exists
        ? prev.ideas.map((i) => (i.id === idea.id ? idea : i))
        : [idea, ...prev.ideas];
      return { ...prev, ideas };
    });
  }, []);

  const handleDeleteIdea = useCallback((ideaId: string) => {
    setData((prev) => ({
      ...prev,
      ideas: prev.ideas.filter((i) => i.id !== ideaId),
    }));
  }, []);

  const handleSaveWeeklyReview = useCallback((rev: WeeklyReview) => {
    setData((prev) => {
      const exists = prev.weeklyReviews.some((r) => r.id === rev.id);
      const weeklyReviews = exists
        ? prev.weeklyReviews.map((r) => (r.id === rev.id ? rev : r))
        : [rev, ...prev.weeklyReviews];
      return { ...prev, weeklyReviews };
    });
  }, []);

  const handleDeleteWeeklyReview = useCallback((revId: string) => {
    setData((prev) => ({
      ...prev,
      weeklyReviews: prev.weeklyReviews.filter((r) => r.id !== revId),
    }));
  }, []);

  const handleSaveMonthlyReview = useCallback((rev: MonthlyReview) => {
    setData((prev) => {
      const exists = prev.monthlyReviews.some((r) => r.id === rev.id);
      const monthlyReviews = exists
        ? prev.monthlyReviews.map((r) => (r.id === rev.id ? rev : r))
        : [rev, ...prev.monthlyReviews];
      return { ...prev, monthlyReviews };
    });
  }, []);

  const handleDeleteMonthlyReview = useCallback((revId: string) => {
    setData((prev) => ({
      ...prev,
      monthlyReviews: prev.monthlyReviews.filter((r) => r.id !== revId),
    }));
  }, []);

  if (!loaded) {
    return (
      <div
        style={{
          background: theme.canvas,
          border: `1px solid ${theme.border}`,
          borderRadius: "16px",
          padding: "48px 24px",
          textAlign: "center",
          color: theme.muted,
          fontSize: "14px",
        }}
      >
        Loading Whiteboard...
      </div>
    );
  }

  const navItems: Array<{ id: CommandSection; label: string; icon: React.FC<any> }> = [
    { id: "dashboard", label: "Overview", icon: LayoutDashboard },
    { id: "planning", label: "Planning", icon: Layers },
    { id: "calendar", label: "Calendar", icon: Calendar },
    { id: "ideas", label: "Idea Vault", icon: Lightbulb },
    { id: "reviews", label: "Reviews", icon: TrendingUp },
  ];

  return (
    <div
      style={{
        background: theme.canvas,
        color: theme.text,
        borderRadius: "18px",
        border: `1px solid ${theme.border}`,
        padding: "22px",
        transition: "background 0.2s ease, color 0.2s ease",
        display: "flex",
        flexDirection: "column",
        gap: "22px",
      }}
    >
      {/* Command Center Top Workspace Bar */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          paddingBottom: "16px",
          borderBottom: `1px solid ${theme.border}`,
        }}
      >
        {/* Left: Workspace Title */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span
            className="tj-display"
            style={{
              fontSize: "16px",
              fontWeight: 700,
              letterSpacing: "-0.01em",
              color: theme.text,
              whiteSpace: "nowrap",
            }}
          >
            Whiteboard
          </span>
        </div>

        {/* Center: Clean Section Tabs */}
        <nav
          aria-label="Whiteboard Navigation"
          style={{
            display: "flex",
            gap: "4px",
            padding: "4px",
            borderRadius: "11px",
            background: theme.surface,
            border: `1px solid ${theme.border}`,
            flexWrap: "wrap",
          }}
        >
          {navItems.map((item) => {
            const IconComp = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className="tj-focus-visible"
                style={{
                  padding: "7px 13px",
                  borderRadius: "8px",
                  border: "none",
                  background: active ? theme.surfaceSubtle : "transparent",
                  color: active ? theme.text : theme.muted,
                  fontSize: "13px",
                  fontWeight: active ? 600 : 500,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  whiteSpace: "nowrap",
                  boxShadow: active ? `inset 0 0 0 1px ${theme.border}` : "none",
                }}
              >
                <IconComp size={14} color={active ? theme.accent : theme.muted} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Light/Dark Theme Switch & Quick Capture */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <button
            type="button"
            onClick={() => setThemeMode((m) => (m === "dark" ? "light" : "dark"))}
            title={themeMode === "dark" ? "Switch to Light Theme" : "Switch to Dark Theme"}
            className="tj-focus-visible"
            style={{
              height: "36px",
              padding: "0 12px",
              borderRadius: "9px",
              background: theme.surface,
              border: `1px solid ${theme.border}`,
              color: theme.textSecondary,
              fontSize: "12.5px",
              fontWeight: 500,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              whiteSpace: "nowrap",
            }}
          >
            {themeMode === "dark" ? <Sun size={14} /> : <Moon size={14} />}
            <span>{themeMode === "dark" ? "Light" : "Dark"}</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenQuickCapture("task")}
            className="tj-focus-visible"
            style={{
              height: "36px",
              padding: "0 14px",
              borderRadius: "9px",
              background: theme.accent,
              border: "none",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              whiteSpace: "nowrap",
            }}
          >
            <Plus size={15} />
            <span>Quick Capture</span>
          </button>
        </div>
      </div>

      {/* Storage Error Banner if any */}
      {storageError && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: "10px",
            background: theme.dangerSoft,
            border: `1px solid ${theme.danger}`,
            color: theme.danger,
            fontSize: "13px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <AlertCircle size={16} />
            <span>{storageError}</span>
          </div>
          <button
            type="button"
            onClick={() => setStorageError(null)}
            style={{
              background: "transparent",
              border: "none",
              color: theme.danger,
              cursor: "pointer",
              fontSize: "12px",
              fontWeight: 600,
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Active Section Viewport */}
      {activeSection === "dashboard" && (
        <CommandDashboard
          data={data}
          theme={theme}
          onNavigateSection={handleNavigateSection}
          onOpenQuickCapture={handleOpenQuickCapture}
          onToggleTask={handleToggleTask}
        />
      )}

      {activeSection === "planning" && (
        <PlanningSystem
          data={data}
          theme={theme}
          activeLevel={activePlanLevel}
          onChangeLevel={setActivePlanLevel}
          onUpdateVision={handleUpdateVision}
          onSaveGoal={handleSaveGoal}
          onDeleteGoal={handleDeleteGoal}
          onSaveTask={handleSaveTask}
          onDeleteTask={handleDeleteTask}
          onToggleTask={handleToggleTask}
        />
      )}

      {activeSection === "calendar" && (
        <AppleCalendar
          data={data}
          theme={theme}
          onSaveEvent={handleSaveEvent}
          onDeleteEvent={handleDeleteEvent}
          onToggleTask={handleToggleTask}
          onJumpToPlanning={(lvl) => handleNavigateSection("planning", lvl || "year")}
        />
      )}

      {activeSection === "ideas" && (
        <IdeaVault
          ideas={data.ideas}
          theme={theme}
          onSaveIdea={handleSaveIdea}
          onDeleteIdea={handleDeleteIdea}
        />
      )}

      {activeSection === "reviews" && (
        <ProgressReviews
          data={data}
          theme={theme}
          onSaveWeeklyReview={handleSaveWeeklyReview}
          onDeleteWeeklyReview={handleDeleteWeeklyReview}
          onSaveMonthlyReview={handleSaveMonthlyReview}
          onDeleteMonthlyReview={handleDeleteMonthlyReview}
        />
      )}

      {/* Quick Capture Global Modal */}
      <QuickCaptureModal
        isOpen={quickCaptureOpen}
        initialTab={quickCaptureTab}
        goals={data.goals}
        theme={theme}
        onClose={() => setQuickCaptureOpen(false)}
        onAddTask={handleSaveTask}
        onAddGoal={handleSaveGoal}
        onAddEvent={handleSaveEvent}
        onAddIdea={handleSaveIdea}
      />
    </div>
  );
};
