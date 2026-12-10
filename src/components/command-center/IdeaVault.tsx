import React, { useState, useMemo } from "react";
import { Pin, Search, Plus, Pencil, Trash2, X } from "lucide-react";
import { IdeaCategory, IdeaNote } from "../../types";
import { createUid, formatShortDate } from "../../utils/commandCenterStorage";
import { CommandThemeTokens, getCategoryColor } from "./theme";

const IDEA_CATEGORIES: IdeaCategory[] = [
  "Trading",
  "Strategy",
  "Business",
  "Finance",
  "Learning",
  "Personal",
  "Future Plan",
  "Other",
];

interface IdeaVaultProps {
  ideas: IdeaNote[];
  theme: CommandThemeTokens;
  onSaveIdea: (idea: IdeaNote) => void;
  onDeleteIdea: (id: string) => void;
}

export const IdeaVault: React.FC<IdeaVaultProps> = ({
  ideas,
  theme,
  onSaveIdea,
  onDeleteIdea,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"All" | IdeaCategory>("All");
  const [pinnedOnly, setPinnedOnly] = useState(false);

  // Quick inline composer state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<IdeaCategory>("Trading");
  const [pinned, setPinned] = useState(false);

  // Edit modal state
  const [editingIdea, setEditingIdea] = useState<IdeaNote | null>(null);
  const [eTitle, setETitle] = useState("");
  const [eDesc, setEDesc] = useState("");
  const [eCategory, setECategory] = useState<IdeaCategory>("Trading");
  const [ePinned, setEPinned] = useState(false);

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !description.trim()) return;
    const nowIso = new Date().toISOString();
    onSaveIdea({
      id: createUid("idea"),
      title: title.trim() || "Untitled Note",
      description: description.trim(),
      category,
      pinned,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    setTitle("");
    setDescription("");
    setPinned(false);
  };

  const openEdit = (idea: IdeaNote) => {
    setEditingIdea(idea);
    setETitle(idea.title);
    setEDesc(idea.description);
    setECategory(idea.category);
    setEPinned(idea.pinned);
  };

  const handleEditSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIdea) return;
    onSaveIdea({
      ...editingIdea,
      title: eTitle.trim() || "Untitled Note",
      description: eDesc.trim(),
      category: eCategory,
      pinned: ePinned,
      updatedAt: new Date().toISOString(),
    });
    setEditingIdea(null);
  };

  const filteredIdeas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ideas
      .filter((n) => (pinnedOnly ? n.pinned : true))
      .filter((n) => (categoryFilter === "All" ? true : n.category === categoryFilter))
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.description.toLowerCase().includes(q) ||
          n.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [ideas, pinnedOnly, categoryFilter, searchQuery]);

  const pinnedIdeas = filteredIdeas.filter((n) => n.pinned);
  const regularIdeas = filteredIdeas.filter((n) => !n.pinned);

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

  const renderIdeaCard = (idea: IdeaNote) => {
    const catColor = getCategoryColor(idea.category, theme.mode);
    return (
      <div
        key={idea.id}
        style={{
          background: theme.surface,
          border: `1px solid ${idea.pinned ? theme.borderStrong : theme.border}`,
          borderRadius: "14px",
          padding: "16px 18px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
            <h4 className="tj-display" style={{ margin: 0, fontSize: "15px", fontWeight: 600, color: theme.text }}>
              {idea.title}
            </h4>
            <button
              type="button"
              onClick={() =>
                onSaveIdea({
                  ...idea,
                  pinned: !idea.pinned,
                  updatedAt: new Date().toISOString(),
                })
              }
              title={idea.pinned ? "Unpin idea" : "Pin important idea"}
              className="tj-focus-visible"
              style={{
                background: idea.pinned ? theme.accentSoft : "transparent",
                border: "none",
                borderRadius: "6px",
                padding: "5px",
                color: idea.pinned ? theme.accentText : theme.muted,
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <Pin size={14} />
            </button>
          </div>

          {idea.description && (
            <p
              style={{
                margin: "8px 0 0",
                fontSize: "13.5px",
                lineHeight: 1.55,
                color: theme.textSecondary,
                whiteSpace: "pre-wrap",
              }}
            >
              {idea.description}
            </p>
          )}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            paddingTop: "10px",
            borderTop: `1px solid ${theme.border}`,
            fontSize: "12px",
            color: theme.muted,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ color: catColor.text, fontWeight: 600 }}>{idea.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tj-mono" style={{ fontVariantNumeric: "tabular-nums" }}>
              {formatShortDate(idea.updatedAt.slice(0, 10))}
            </span>
          </div>

          <div style={{ display: "flex", gap: "4px" }}>
            <button
              type="button"
              onClick={() => openEdit(idea)}
              title="Edit note"
              className="tj-focus-visible"
              style={{
                background: "transparent",
                border: "none",
                color: theme.muted,
                cursor: "pointer",
                padding: "5px",
                borderRadius: "6px",
              }}
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              onClick={() => onDeleteIdea(idea.id)}
              title="Delete note"
              className="tj-focus-visible"
              style={{
                background: "transparent",
                border: "none",
                color: theme.muted,
                cursor: "pointer",
                padding: "5px",
                borderRadius: "6px",
              }}
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Quick Note Composer */}
      <form
        onSubmit={handleQuickCreate}
        style={{
          background: theme.surface,
          border: `1px solid ${theme.border}`,
          borderRadius: "14px",
          padding: "20px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h2 className="tj-display" style={{ margin: 0, fontSize: "18px", fontWeight: 700, color: theme.text }}>
              Idea Vault
            </h2>
            <p style={{ margin: "2px 0 0", fontSize: "13px", color: theme.muted }}>
              Save thoughts, strategy hypotheses, business ideas, and future plans. Auto-saved instantly.
            </p>
          </div>
        </div>

        <input
          type="text"
          style={inputStyle}
          placeholder="Idea or note title..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <textarea
          rows={3}
          style={{ ...inputStyle, resize: "vertical" }}
          placeholder="Write down the raw thought, observation, or blueprint..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as IdeaCategory)}
              style={{
                ...inputStyle,
                width: "auto",
                padding: "7px 12px",
                fontSize: "12.5px",
              }}
            >
              {IDEA_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "12.5px",
                color: theme.textSecondary,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
              />
              Pin important note
            </label>
          </div>

          <button
            type="submit"
            disabled={!title.trim() && !description.trim()}
            className="tj-focus-visible"
            style={{
              padding: "8px 16px",
              borderRadius: "9px",
              background: theme.accent,
              color: "#fff",
              border: "none",
              fontSize: "13px",
              fontWeight: 600,
              cursor: !title.trim() && !description.trim() ? "not-allowed" : "pointer",
              opacity: !title.trim() && !description.trim() ? 0.55 : 1,
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Plus size={15} /> Save to Vault
          </button>
        </div>
      </form>

      {/* Search & Filter Bar */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <div style={{ position: "relative", flex: "1 1 260px", maxWidth: "360px" }}>
          <Search
            size={15}
            color={theme.muted}
            style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }}
          />
          <input
            type="text"
            placeholder="Search ideas, strategies, notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              ...inputStyle,
              paddingLeft: "36px",
              background: theme.surface,
            }}
          />
        </div>

        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            onClick={() => setPinnedOnly(!pinnedOnly)}
            className="tj-focus-visible"
            style={{
              padding: "6px 11px",
              borderRadius: "8px",
              border: `1px solid ${pinnedOnly ? theme.accent : theme.border}`,
              background: pinnedOnly ? theme.accentSoft : theme.surface,
              color: pinnedOnly ? theme.accentText : theme.textSecondary,
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <Pin size={12} /> Pinned Only
          </button>

          {(["All", ...IDEA_CATEGORIES] as Array<"All" | IdeaCategory>).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className="tj-focus-visible"
                style={{
                  padding: "6px 10px",
                  borderRadius: "8px",
                  border: `1px solid ${active ? theme.accent : theme.border}`,
                  background: active ? theme.accentSoft : theme.surface,
                  color: active ? theme.accentText : theme.textSecondary,
                  fontSize: "12px",
                  fontWeight: active ? 600 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State or Notes Grid */}
      {filteredIdeas.length === 0 ? (
        <div
          style={{
            background: theme.surface,
            border: `1px solid ${theme.border}`,
            borderRadius: "14px",
            padding: "40px 20px",
            textAlign: "center",
            color: theme.muted,
          }}
        >
          <p style={{ margin: 0, fontSize: "14px" }}>
            {ideas.length === 0
              ? "Your Idea Vault is empty. Capture your first strategy thought, business idea, or future plan above."
              : "No notes match your search or category filter."}
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {pinnedIdeas.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ fontSize: "12.5px", fontWeight: 600, color: theme.muted }}>
                Pinned Ideas ({pinnedIdeas.length})
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
                  gap: "14px",
                }}
              >
                {pinnedIdeas.map(renderIdeaCard)}
              </div>
            </div>
          )}

          {regularIdeas.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {pinnedIdeas.length > 0 && (
                <div style={{ fontSize: "12.5px", fontWeight: 600, color: theme.muted }}>
                  All Notes ({regularIdeas.length})
                </div>
              )}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
                  gap: "14px",
                }}
              >
                {regularIdeas.map(renderIdeaCard)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Edit Modal */}
      {editingIdea && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: theme.modalOverlay,
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setEditingIdea(null)}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "500px",
              background: theme.surfaceElevated,
              border: `1px solid ${theme.borderStrong}`,
              borderRadius: "16px",
              padding: "22px",
              boxShadow: theme.shadow,
              color: theme.text,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <h3 className="tj-display" style={{ margin: 0, fontSize: "17px", fontWeight: 700 }}>
                Edit Note
              </h3>
              <button
                type="button"
                onClick={() => setEditingIdea(null)}
                style={{ background: "none", border: "none", color: theme.muted, cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleEditSave} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <input
                type="text"
                style={inputStyle}
                value={eTitle}
                onChange={(e) => setETitle(e.target.value)}
                autoFocus
              />
              <textarea
                rows={5}
                style={{ ...inputStyle, resize: "vertical" }}
                value={eDesc}
                onChange={(e) => setEDesc(e.target.value)}
              />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <select
                  value={eCategory}
                  onChange={(e) => setECategory(e.target.value as IdeaCategory)}
                  style={{ ...inputStyle, width: "auto" }}
                >
                  {IDEA_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={ePinned}
                    onChange={(e) => setEPinned(e.target.checked)}
                  />
                  Pinned
                </label>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
                <button
                  type="button"
                  onClick={() => setEditingIdea(null)}
                  style={{
                    padding: "8px 14px",
                    borderRadius: "8px",
                    background: "transparent",
                    border: `1px solid ${theme.borderStrong}`,
                    color: theme.textSecondary,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    padding: "8px 16px",
                    borderRadius: "8px",
                    background: theme.accent,
                    border: "none",
                    color: "#fff",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
