"use client";

/**
 * Bare ECharts wrapper (no echarts-for-react) so the replay loop can drive
 * dataZoom imperatively without React re-render churn. Owns the chart instance,
 * a ResizeObserver (critical inside an iframe), and a ReplayController.
 */

import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { LineChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
  LegendComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { EChartsType } from "echarts/core";
import type { Dataset } from "@/lib/model/types";
import { buildOption } from "@/lib/chart/buildOption";
import { ReplayController } from "@/lib/replay/engine";

echarts.use([
  LineChart,
  GridComponent,
  TooltipComponent,
  DataZoomComponent,
  LegendComponent,
  CanvasRenderer,
]);

/** Min interval between onCursor callbacks (legend updates), ms. */
const CURSOR_THROTTLE = 90;

export interface TrendChartProps {
  dataset: Dataset;
  /** Tooltip + mouse-wheel zoom/pan when true; locked view when false. */
  interactive: boolean;
  autoPlay?: boolean;
  /** Series ids whose lines are currently hidden (toggled off in the legend). */
  hidden?: ReadonlySet<string>;
  /** Receives the live ReplayController (or null on teardown). */
  onController?: (c: ReplayController | null) => void;
  /** Throttled trailing-edge time of the replay window (epoch ms). */
  onCursor?: (ms: number) => void;
}

export default function TrendChart({
  dataset,
  interactive,
  autoPlay = false,
  hidden,
  onController,
  onCursor,
}: TrendChartProps) {
  const elRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<EChartsType | null>(null);
  // Keep latest callbacks without re-running the init effect.
  const cbRef = useRef({ onController, onCursor });
  useEffect(() => {
    cbRef.current = { onController, onCursor };
  });

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;

    const chart = echarts.init(el, undefined, { renderer: "canvas" });
    chartRef.current = chart;
    chart.setOption(
      buildOption(dataset, { interactive }) as Parameters<
        EChartsType["setOption"]
      >[0],
    );

    let lastCursorEmit = 0;
    const controller = new ReplayController(chart, {
      start: dataset.timeRange.start,
      end: dataset.timeRange.end,
      windowMs: dataset.replay.windowMs,
      speed: dataset.replay.speed,
      onTick: (ms) => {
        const now = performance.now();
        if (now - lastCursorEmit >= CURSOR_THROTTLE) {
          lastCursorEmit = now;
          cbRef.current.onCursor?.(ms);
        }
      },
    });
    cbRef.current.onController?.(controller);
    if (autoPlay) controller.play();

    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);

    return () => {
      ro.disconnect();
      controller.destroy();
      cbRef.current.onController?.(null);
      chart.dispose();
      chartRef.current = null;
    };
    // Re-init when the dataset, interactivity, or autoplay changes.
  }, [dataset, interactive, autoPlay]);

  // Apply legend visibility imperatively (no re-init → preserves zoom/replay).
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    for (const s of dataset.series) {
      chart.dispatchAction({
        type: hidden?.has(s.id) ? "legendUnSelect" : "legendSelect",
        name: s.name,
      });
    }
  }, [hidden, dataset]);

  return <div ref={elRef} style={{ width: "100%", height: "100%" }} />;
}
