"use client";

/**
 * Client-only loader for TrendChart. ECharts touches the DOM/canvas at import,
 * so it must never run on the server. `ssr: false` is only allowed from a
 * Client Component, which this is.
 */

import dynamic from "next/dynamic";
import type { TrendChartProps } from "./TrendChart";

const TrendChart = dynamic(() => import("./TrendChart"), {
  ssr: false,
  loading: () => (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "grid",
        placeItems: "center",
        color: "var(--text-muted)",
        fontSize: 13,
      }}
    >
      Loading chart…
    </div>
  ),
});

export default function TrendChartClient(props: TrendChartProps) {
  return <TrendChart {...props} />;
}
