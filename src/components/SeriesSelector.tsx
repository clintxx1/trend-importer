"use client";

/**
 * Checkbox list of a dataset's series. Lets the user pick which tags appear in
 * the previewed chart and the generated embed URL. `selected === null` means
 * "all selected" (the default); otherwise it's the set of chosen series ids.
 */

import type { Dataset } from "@/lib/model/types";

export interface SeriesSelectorProps {
  dataset: Dataset;
  /** null = all series selected. */
  selected: ReadonlySet<string> | null;
  onChange: (next: ReadonlySet<string> | null) => void;
}

export default function SeriesSelector({
  dataset,
  selected,
  onChange,
}: SeriesSelectorProps) {
  const allIds = dataset.series.map((s) => s.id);
  const isSelected = (id: string) => selected === null || selected.has(id);
  const selectedCount = selected === null ? allIds.length : selected.size;

  const toggle = (id: string) => {
    const base = new Set<string>(selected ?? allIds);
    if (base.has(id)) base.delete(id);
    else base.add(id);
    // Collapse "all checked" back to null for a clean (no-param) embed URL.
    onChange(base.size === allIds.length ? null : base);
  };

  return (
    <section
      style={{
        border: "1px solid var(--panel-border)",
        borderRadius: 10,
        padding: 14,
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ fontWeight: 600, fontSize: 14 }}>Series to plot</span>
        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
          {selectedCount} of {allIds.length} selected
        </span>
        <button
          onClick={() => onChange(null)}
          disabled={selected === null}
          style={linkBtn(selected === null)}
        >
          Select all
        </button>
        <button
          onClick={() => onChange(new Set())}
          disabled={selectedCount === 0}
          style={linkBtn(selectedCount === 0)}
        >
          Clear
        </button>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        {dataset.series.map((s) => {
          const on = isSelected(s.id);
          return (
            <label
              key={s.id}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "5px 10px",
                border: "1px solid var(--panel-border)",
                borderRadius: 999,
                background: on ? "#fff" : "var(--panel)",
                cursor: "pointer",
                fontSize: 12.5,
                opacity: on ? 1 : 0.55,
                userSelect: "none",
              }}
              title={`${s.rawName}${s.unit ? ` (${s.unit})` : ""}`}
            >
              <input
                type="checkbox"
                checked={on}
                onChange={() => toggle(s.id)}
                style={{ accentColor: s.color, margin: 0 }}
              />
              <span
                aria-hidden
                style={{
                  width: 12,
                  height: 0,
                  borderTop: `3px solid ${s.color}`,
                  flexShrink: 0,
                }}
              />
              <span style={{ color: "var(--text)" }}>{s.name}</span>
              {s.unit && (
                <span style={{ color: "var(--text-muted)" }}>{s.unit}</span>
              )}
            </label>
          );
        })}
      </div>
    </section>
  );
}

function linkBtn(disabled: boolean): React.CSSProperties {
  return {
    border: "none",
    background: "none",
    padding: 0,
    fontSize: 12,
    fontWeight: 600,
    color: disabled ? "var(--text-muted)" : "var(--accent)",
    cursor: disabled ? "default" : "pointer",
  };
}
