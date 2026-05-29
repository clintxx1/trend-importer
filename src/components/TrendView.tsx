"use client";

/**
 * Composes the trend widget: chart + WebIQ-style legend rail, plus optional
 * replay controls (upload mode only). The embed view passes showControls=false
 * and autoPlay so it renders graph-only and starts scrolling immediately.
 */

import { useCallback, useRef, useState } from "react";
import type { Dataset } from "@/lib/model/types";
import type { ReplayController } from "@/lib/replay/engine";
import TrendChartClient from "./TrendChartClient";
import LegendPanel from "./LegendPanel";

export interface TrendViewProps {
  dataset: Dataset;
  mode: "upload" | "embed";
  showControls?: boolean;
  /** Show the right-hand legend rail with live values (default true). */
  showLegend?: boolean;
  /** Tooltip + mouse-wheel zoom/pan + emphasis (default true). */
  interactive?: boolean;
}

const SPEEDS = [0.5, 1, 2, 4];

export default function TrendView({
  dataset,
  mode,
  showControls = mode === "upload",
  showLegend = true,
  interactive = true,
}: TrendViewProps) {
  const controllerRef = useRef<ReplayController | null>(null);
  const baseSpeed = dataset.replay.speed;

  const [cursorMs, setCursorMs] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speedMult, setSpeedMult] = useState(1);
  // Series toggled off via the legend.
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());

  const toggleSeries = useCallback((id: string) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleController = useCallback(
    (c: ReplayController | null) => {
      controllerRef.current = c;
      if (c) {
        // Reflect play-state changes the controller drives internally.
        setPlaying(c.isPlaying);
      }
    },
    [],
  );

  const togglePlay = () => {
    const c = controllerRef.current;
    if (!c) return;
    c.toggle();
    setPlaying(c.isPlaying);
  };

  const changeSpeed = (mult: number) => {
    setSpeedMult(mult);
    controllerRef.current?.setSpeed(baseSpeed * mult);
  };

  const onSeek = (frac: number) => {
    controllerRef.current?.seekFraction(frac);
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        minHeight: 0,
        background: "var(--bg)",
      }}
    >
      {showControls && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            padding: "8px 12px",
            borderBottom: "1px solid var(--panel-border)",
            flexShrink: 0,
          }}
        >
          <button
            onClick={togglePlay}
            style={btnStyle}
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? "❚❚ Pause" : "▶ Play"}
          </button>

          <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Speed</span>
            {SPEEDS.map((m) => (
              <button
                key={m}
                onClick={() => changeSpeed(m)}
                style={{
                  ...chipStyle,
                  ...(speedMult === m ? chipActiveStyle : null),
                }}
              >
                {m}×
              </button>
            ))}
          </div>

          <input
            type="range"
            min={0}
            max={1000}
            defaultValue={1000}
            onChange={(e) => onSeek(Number(e.target.value) / 1000)}
            style={{ flex: 1, accentColor: "var(--accent)" }}
            aria-label="Seek"
          />
        </div>
      )}

      <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
        <div style={{ flex: 1, minWidth: 0, position: "relative" }}>
          <TrendChartClient
            dataset={dataset}
            interactive={interactive}
            autoPlay={mode === "embed"}
            hidden={hidden}
            onController={handleController}
            onCursor={setCursorMs}
          />
        </div>
        {showLegend && (
          <div
            style={{
              width: 240,
              flexShrink: 0,
              borderLeft: "1px solid var(--panel-border)",
              minHeight: 0,
            }}
          >
            <LegendPanel
              dataset={dataset}
              cursorMs={cursorMs}
              hidden={hidden}
              onToggle={toggleSeries}
            />
          </div>
        )}
      </div>
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  border: "1px solid var(--panel-border)",
  background: "var(--panel)",
  borderRadius: 6,
  padding: "6px 12px",
  fontSize: 13,
  fontWeight: 600,
  color: "var(--text)",
  cursor: "pointer",
};

const chipStyle: React.CSSProperties = {
  border: "1px solid var(--panel-border)",
  background: "#fff",
  borderRadius: 5,
  padding: "4px 8px",
  fontSize: 12,
  color: "var(--text-muted)",
  cursor: "pointer",
};

const chipActiveStyle: React.CSSProperties = {
  background: "var(--accent)",
  // Use the `border` shorthand (not borderColor) so toggling active state
  // doesn't mix shorthand + non-shorthand for the same property.
  border: "1px solid var(--accent)",
  color: "#fff",
};
