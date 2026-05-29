/**
 * Largest-Triangle-Three-Buckets (LTTB) downsampling. Produces a visually
 * faithful low-point-count approximation of a dense series so the full-range
 * preview and the moving replay window stay smooth even for ~300k-point series.
 *
 * Null values mark recorder gaps and must survive downsampling as line breaks,
 * so we split the series at gaps, LTTB each contiguous segment with a
 * proportional point budget, and re-join with the null separators preserved.
 */

import type { Point } from "./types";

/** LTTB over a gap-free run of finite-valued points. */
function lttbSegment(data: Point[], threshold: number): Point[] {
  const n = data.length;
  if (threshold >= n) return data.slice();
  // Below LTTB's 3-bucket minimum, keep just the endpoints (don't fall back to
  // returning the whole segment, which would defeat downsampling).
  if (threshold < 3) return n >= 2 ? [data[0], data[n - 1]] : data.slice();

  const sampled: Point[] = [];
  const bucketSize = (n - 2) / (threshold - 2);

  let a = 0; // initially the first point is always kept
  sampled.push(data[0]);

  for (let i = 0; i < threshold - 2; i++) {
    // Next bucket's average point (for the triangle's third vertex).
    const avgStart = Math.floor((i + 1) * bucketSize) + 1;
    const avgEnd = Math.min(Math.floor((i + 2) * bucketSize) + 1, n);
    let avgX = 0;
    let avgY = 0;
    const avgCount = avgEnd - avgStart;
    for (let j = avgStart; j < avgEnd; j++) {
      avgX += data[j][0];
      avgY += data[j][1] as number;
    }
    avgX /= avgCount;
    avgY /= avgCount;

    // Current bucket range to pick the point of max triangle area from.
    const rangeStart = Math.floor(i * bucketSize) + 1;
    const rangeEnd = Math.floor((i + 1) * bucketSize) + 1;

    const ax = data[a][0];
    const ay = data[a][1] as number;

    let maxArea = -1;
    let chosen = rangeStart;
    for (let j = rangeStart; j < rangeEnd; j++) {
      const area = Math.abs(
        (ax - avgX) * ((data[j][1] as number) - ay) -
          (ax - data[j][0]) * (avgY - ay),
      );
      if (area > maxArea) {
        maxArea = area;
        chosen = j;
      }
    }
    sampled.push(data[chosen]);
    a = chosen;
  }

  sampled.push(data[n - 1]);
  return sampled;
}

/**
 * Downsample a full series (which may contain null gaps) to at most ~`target`
 * points, preserving gaps as null separators.
 */
export function downsample(points: Point[], target: number): Point[] {
  if (points.length <= target) return points;

  // Split into contiguous non-null segments, remembering where gaps were.
  const segments: Point[][] = [];
  let current: Point[] = [];
  for (const p of points) {
    if (p[1] === null) {
      if (current.length) segments.push(current);
      current = [];
    } else {
      current.push(p);
    }
  }
  if (current.length) segments.push(current);

  if (segments.length === 0) return points.slice(0, target);

  const totalKept = segments.reduce((s, seg) => s + seg.length, 0);
  const out: Point[] = [];
  for (let s = 0; s < segments.length; s++) {
    const seg = segments[s];
    // Allocate budget proportional to segment size, min 2 points per segment.
    const budget = Math.max(2, Math.round((seg.length / totalKept) * target));
    const reduced = lttbSegment(seg, budget);
    if (s > 0) {
      // Insert a null break between segments at the boundary timestamp.
      out.push([reduced[0][0], null]);
    }
    out.push(...reduced);
  }
  return out;
}
