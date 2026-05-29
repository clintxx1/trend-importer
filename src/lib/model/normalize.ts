/**
 * Turn a format-agnostic ParseResult into the normalized Dataset the rest of the
 * app consumes: sort points, compute stats, resolve units + display names,
 * assign colors, build the LTTB preview tier, group by unit into axes, and pick
 * sensible replay defaults.
 */

import type {
  Dataset,
  ParseResult,
  Point,
  ReplaySettings,
  Series,
  SeriesStats,
} from "./types";
import { downsample } from "./downsample";
import { groupByUnit } from "./groupByUnit";
import { colorForIndex } from "./palette";
import { extractUnitFromName } from "./units";

/** Target point count for the downsampled preview tier. */
const PREVIEW_TARGET = 3000;
/** Above this many points, build a preview tier. */
const PREVIEW_THRESHOLD = 4000;
/** Roughly how long (seconds) a full replay scroll should take by default. */
const REPLAY_SCROLL_SECONDS = 40;

export function normalize(parsed: ParseResult): Dataset {
  const series: Series[] = [];
  let gMinT = Infinity;
  let gMaxT = -Infinity;

  parsed.series.forEach((raw, i) => {
    // Ensure ascending by time (parsers usually deliver sorted, but be safe).
    const points = raw.points.slice().sort((a, b) => a[0] - b[0]);
    if (points.length === 0) return;

    const stats = computeStats(points);
    if (stats.count === 0) return; // all-null series carries no signal

    const extracted = extractUnitFromName(raw.rawName);
    const unit = raw.unit ?? extracted.unit;
    const name = extracted.cleanName || raw.rawName;

    const s: Series = {
      id: raw.id,
      name,
      rawName: raw.rawName,
      unit,
      color: colorForIndex(i),
      points,
      preview:
        points.length > PREVIEW_THRESHOLD
          ? downsample(points, PREVIEW_TARGET)
          : undefined,
      display: raw.display,
      stats,
    };
    series.push(s);

    gMinT = Math.min(gMinT, stats.tMin);
    gMaxT = Math.max(gMaxT, stats.tMax);
  });

  const start = Number.isFinite(gMinT) ? gMinT : 0;
  const end = Number.isFinite(gMaxT) ? gMaxT : start + 1;

  const unitGroups = groupByUnit(series);

  return {
    id: typeof crypto !== "undefined" ? crypto.randomUUID() : String(Date.now()),
    sourceName: parsed.sourceName,
    sourceType: parsed.sourceType,
    createdAt: Date.now(),
    timeRange: { start, end },
    series,
    unitGroups,
    replay: defaultReplay(start, end),
    notes: parsed.notes,
  };
}

/**
 * Default replay settings for a time span: a window ~1/6 of the range that
 * scrolls the full span in ~REPLAY_SCROLL_SECONDS. speed = data-ms per real-ms.
 */
export function defaultReplay(start: number, end: number): ReplaySettings {
  const range = Math.max(1, end - start);
  const windowMs = Math.max(1, Math.round(range / 6));
  const scrollSpan = Math.max(1, range - windowMs);
  return { windowMs, speed: scrollSpan / (REPLAY_SCROLL_SECONDS * 1000) };
}

function computeStats(points: Point[]): SeriesStats {
  let count = 0;
  let vMin = Infinity;
  let vMax = -Infinity;
  const tMin = points[0][0];
  const tMax = points[points.length - 1][0];
  for (const [, v] of points) {
    if (v === null || !Number.isFinite(v)) continue;
    count++;
    if (v < vMin) vMin = v;
    if (v > vMax) vMax = v;
  }
  return { count, vMin, vMax, tMin, tMax };
}
