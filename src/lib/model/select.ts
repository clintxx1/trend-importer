/**
 * Filter a Dataset down to a subset of series and rebuild the derived fields
 * (unit groups / axes, time range, replay defaults) so the chart only shows
 * the chosen tags and only the axes they need.
 *
 * Used by the /upload checkboxes (matching by series id) and by /embed's
 * ?series= param (matching by the human-readable tag name). Matching is
 * case-insensitive against id, rawName, and the cleaned display name.
 */

import type { Dataset } from "./types";
import { groupByUnit } from "./groupByUnit";
import { defaultReplay } from "./normalize";

export function selectSeries(ds: Dataset, keys: string[] | null): Dataset {
  if (!keys || keys.length === 0) return ds;

  const want = new Set(keys.map((k) => k.trim().toLowerCase()).filter(Boolean));
  if (want.size === 0) return ds;

  const series = ds.series.filter(
    (s) =>
      want.has(s.id.toLowerCase()) ||
      want.has(s.rawName.toLowerCase()) ||
      want.has(s.name.toLowerCase()),
  );

  // Nothing matched → fall back to the full set rather than a blank chart.
  if (series.length === 0) return ds;
  // Everything matched → no change needed.
  if (series.length === ds.series.length) return ds;

  let start = Infinity;
  let end = -Infinity;
  for (const s of series) {
    start = Math.min(start, s.stats.tMin);
    end = Math.max(end, s.stats.tMax);
  }
  if (!Number.isFinite(start)) {
    start = ds.timeRange.start;
    end = ds.timeRange.end;
  }

  return {
    ...ds,
    series,
    unitGroups: groupByUnit(series),
    timeRange: { start, end },
    replay: defaultReplay(start, end),
  };
}
