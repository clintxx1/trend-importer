/**
 * Group series by unit into UnitGroups, one per distinct unit → one Y-axis on
 * the chart (the WebIQ trend widget stacks one axis per unit). Axis scale is
 * taken from WebIQ display metadata when available, otherwise from the data
 * with a small padding. To keep the chart readable we cap the number of axes;
 * any units beyond the cap are merged onto a shared "misc" axis.
 */

import type { Series, UnitGroup } from "./types";

const MAX_AXES = 5;
const MISC_UNIT = "misc";

export function groupByUnit(series: Series[]): UnitGroup[] {
  // Bucket series by unit, preserving first-seen order and tracking weight.
  const byUnit = new Map<string, Series[]>();
  for (const s of series) {
    const key = s.unit || ""; // unitless groups under ""
    const arr = byUnit.get(key);
    if (arr) arr.push(s);
    else byUnit.set(key, [s]);
  }

  // Rank units by total sample count so the densest data keeps its own axis.
  const ranked = [...byUnit.entries()].sort(
    (a, b) =>
      b[1].reduce((n, s) => n + s.stats.count, 0) -
      a[1].reduce((n, s) => n + s.stats.count, 0),
  );

  const keep = ranked.slice(0, MAX_AXES);
  const overflow = ranked.slice(MAX_AXES);

  const groups: UnitGroup[] = keep.map(([unit, members], i) =>
    makeGroup(unit, members, i),
  );

  if (overflow.length) {
    const merged = overflow.flatMap(([, members]) => members);
    groups.push(makeGroup(MISC_UNIT, merged, groups.length));
  }

  return groups;
}

function makeGroup(unit: string, members: Series[], axisIndex: number): UnitGroup {
  const { min, max } = resolveScale(members);
  return {
    unit,
    axisIndex,
    color: members[0]?.color ?? "#6b7280",
    min,
    max,
    seriesIds: members.map((s) => s.id),
  };
}

/**
 * Resolve an explicit [min, max] axis scale ONLY from WebIQ display metadata
 * (display_min/max, falling back to display_trend_min/max). When there's no
 * metadata we return {} so the chart lets ECharts auto-compute nicely rounded
 * bounds from the data — far cleaner than forcing padded raw-data extents,
 * which produce ugly axis labels like "101.0629985809".
 */
function resolveScale(members: Series[]): { min?: number; max?: number } {
  let dispMin = Infinity;
  let dispMax = -Infinity;
  let hasDisplay = false;

  for (const s of members) {
    const d = s.display;
    const lo = d?.min ?? d?.trendMin;
    const hi = d?.max ?? d?.trendMax;
    if (lo !== undefined && Number.isFinite(lo)) {
      dispMin = Math.min(dispMin, lo);
      hasDisplay = true;
    }
    if (hi !== undefined && Number.isFinite(hi)) {
      dispMax = Math.max(dispMax, hi);
      hasDisplay = true;
    }
  }

  if (hasDisplay && dispMin < dispMax) {
    return { min: dispMin, max: dispMax };
  }
  return {};
}
