/**
 * Build an ECharts option from a normalized Dataset, in the WebIQ trend-widget
 * style: a light theme, one Y-axis per unit (first axis left, the rest stacked
 * on the right with growing offsets), time X-axis, and gap-aware line series.
 *
 * A hidden ECharts legend component is included (show:false) purely so series
 * can be toggled via legendSelect/legendUnSelect actions; the visible legend is
 * our own LegendPanel with live current values.
 */

import type { EChartsOption, LineSeriesOption, YAXisComponentOption } from "echarts";
import type { Dataset, UnitGroup } from "../model/types";

export interface BuildOptions {
  /** When true: tooltip, mouse-wheel zoom/pan. When false: locked view. */
  interactive: boolean;
}

const AXIS_OFFSET = 58; // px between stacked right-hand axes
const TEXT = "#2b2f36";
const MUTED = "#6b7280";
const GRID = "#e7eaee";

export function buildOption(ds: Dataset, opts: BuildOptions): EChartsOption {
  const rightCount = Math.max(0, ds.unitGroups.length - 1);

  const yAxis: YAXisComponentOption[] = ds.unitGroups.map((g) =>
    buildYAxis(g, rightCount),
  );

  const axisIndexBySeries = new Map<string, number>();
  for (const g of ds.unitGroups) {
    for (const id of g.seriesIds) axisIndexBySeries.set(id, g.axisIndex);
  }

  const interactive = opts.interactive;

  const series: LineSeriesOption[] = ds.series.map((s) => ({
    type: "line",
    name: s.name,
    id: s.id,
    yAxisIndex: axisIndexBySeries.get(s.id) ?? 0,
    showSymbol: false,
    symbol: "none",
    connectNulls: true, // draw a continuous line across recorder gaps
    sampling: "lttb",
    lineStyle: { width: 1.5, color: s.color },
    itemStyle: { color: s.color },
    emphasis: { disabled: !interactive },
    // Use the downsampled preview tier when present; full points otherwise.
    data: s.preview ?? s.points,
  }));

  return {
    animation: false,
    backgroundColor: "transparent",
    textStyle: { fontFamily: "var(--font-sans)" },
    grid: {
      left: 56,
      right: rightCount > 0 ? 28 + rightCount * AXIS_OFFSET : 20,
      top: 24,
      bottom: 44,
    },
    tooltip: interactive
      ? {
          trigger: "axis",
          axisPointer: { type: "line", lineStyle: { color: MUTED } },
          backgroundColor: "rgba(255,255,255,0.96)",
          borderColor: GRID,
          textStyle: { color: TEXT, fontSize: 12 },
        }
      : { show: false },
    // Hidden legend: not drawn, but lets us toggle series visibility via
    // legendSelect/legendUnSelect actions. Our visible legend is LegendPanel.
    legend: { show: false, selectedMode: true },
    xAxis: {
      type: "time",
      axisLine: { lineStyle: { color: GRID } },
      axisLabel: { color: MUTED, hideOverlap: true },
      splitLine: { show: true, lineStyle: { color: GRID, type: "solid" } },
      axisPointer: { show: interactive },
    },
    yAxis,
    dataZoom: [
      {
        type: "inside",
        xAxisIndex: 0,
        filterMode: "none", // pan the view, keep all data mounted for replay
        zoomLock: !interactive,
        moveOnMouseMove: interactive,
        moveOnMouseWheel: false,
        zoomOnMouseWheel: interactive,
      },
    ],
    series,
  };
}

/** Compact, human-readable axis tick label (avoids long float strings). */
function fmtAxis(v: number): string {
  if (!Number.isFinite(v)) return "";
  if (v === 0) return "0";
  const abs = Math.abs(v);
  if (abs >= 1000 || abs < 0.01) {
    return v.toLocaleString(undefined, { maximumSignificantDigits: 3 });
  }
  return v.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function buildYAxis(g: UnitGroup, rightCount: number): YAXisComponentOption {
  const isLeft = g.axisIndex === 0;
  const rightPos = g.axisIndex - 1; // 0-based index among right axes
  void rightCount;
  return {
    type: "value",
    name: g.unit || "value",
    nameTextStyle: { color: MUTED, fontSize: 11, align: isLeft ? "right" : "left" },
    nameGap: 8,
    position: isLeft ? "left" : "right",
    offset: isLeft ? 0 : rightPos * AXIS_OFFSET,
    min: g.min,
    max: g.max,
    // Let ECharts pick nicely rounded bounds when no explicit scale is given.
    scale: true,
    axisLine: { show: true, lineStyle: { color: g.color } },
    axisTick: { show: true, lineStyle: { color: g.color } },
    axisLabel: { color: MUTED, fontSize: 11, formatter: fmtAxis },
    // Only the primary (left) axis draws horizontal gridlines, like WebIQ.
    splitLine: { show: isLeft, lineStyle: { color: GRID } },
  };
}
