"use client";

/**
 * WebIQ-style legend rail: one row per series with a color marker, name, unit,
 * and the live value at the replay cursor. Values are looked up by binary
 * search on each series' sorted points.
 */

import { useMemo } from "react";
import type { Dataset, Point } from "@/lib/model/types";

export interface LegendPanelProps {
  dataset: Dataset;
  /** Replay cursor time (epoch ms); null = show latest sample. */
  cursorMs: number | null;
  /** Series ids currently toggled off. */
  hidden?: ReadonlySet<string>;
  /** Click handler to toggle a series on/off. */
  onToggle?: (id: string) => void;
}

export default function LegendPanel({
  dataset,
  cursorMs,
  hidden,
  onToggle,
}: LegendPanelProps) {
  const rows = useMemo(() => {
    return dataset.series.map((s) => {
      const t = cursorMs ?? s.stats.tMax;
      const value = valueAt(s.points, t);
      return { id: s.id, name: s.name, unit: s.unit, color: s.color, value };
    });
  }, [dataset, cursorMs]);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        padding: "4px 8px",
        overflowY: "auto",
        height: "100%",
      }}
    >
      {rows.map((r) => {
        const off = hidden?.has(r.id) ?? false;
        return (
          <button
            key={r.id}
            type="button"
            onClick={() => onToggle?.(r.id)}
            disabled={!onToggle}
            title={onToggle ? `Toggle ${r.name}` : r.name}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 10px",
              border: "1px solid var(--panel-border)",
              borderRadius: 6,
              background: "var(--panel)",
              minWidth: 0,
              width: "100%",
              textAlign: "left",
              font: "inherit",
              cursor: onToggle ? "pointer" : "default",
              opacity: off ? 0.4 : 1,
            }}
          >
            <span
              aria-hidden
              style={{
                width: 14,
                height: 0,
                borderTop: `3px solid ${r.color}`,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: 13,
                fontWeight: 500,
                color: "var(--text)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                textDecoration: off ? "line-through" : "none",
              }}
            >
              {r.name}
            </span>
            {r.unit && (
              <span
                style={{ fontSize: 11, color: "var(--text-muted)", flexShrink: 0 }}
              >
                {r.unit}
              </span>
            )}
            <span
              style={{
                marginLeft: "auto",
                fontVariantNumeric: "tabular-nums",
                fontSize: 13,
                fontWeight: 600,
                color: "var(--text)",
                flexShrink: 0,
              }}
            >
              {off ? "—" : fmt(r.value)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Rightmost value with t <= target; null if before the series starts / in a gap. */
function valueAt(points: Point[], target: number): number | null {
  if (points.length === 0) return null;
  let lo = 0;
  let hi = points.length - 1;
  let idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid][0] <= target) {
      idx = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (idx === -1) return points[0][1];
  return points[idx][1];
}

function fmt(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return "—";
  const abs = Math.abs(v);
  if (abs !== 0 && abs < 0.01) return v.toExponential(2);
  return v.toLocaleString(undefined, { maximumFractionDigits: 2 });
}
