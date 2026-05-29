/**
 * Dynamic schema detection for tabular sources (CSV, JSON array-of-objects).
 * Figures out which column is the time axis, which columns are numeric series,
 * and whether the data is "wide" (timestamp, colA, colB, …) or "long"
 * (timestamp, tag, value) — then emits RawSeries the normalizer can consume.
 */

import type { Point, RawSeries } from "../model/types";

/** A simple column-oriented table the format parsers produce. */
export interface Table {
  columns: string[];
  rows: Record<string, unknown>[];
}

export interface TableParseResult {
  series: RawSeries[];
  notes: string[];
}

const TIME_NAME_RE = /(^|[\s_])(time|timestamp|date|datetime|ts|epoch)([\s_]|$)/i;
const SAMPLE = 60; // rows to sample for type/format inference

/** Convert a detected time value to epoch ms. */
type ToMs = (raw: unknown) => number | null;

// ---------------------------------------------------------------------------
// Time column detection
// ---------------------------------------------------------------------------

/** Infer an epoch-ms converter for a numeric timestamp by its magnitude. */
function epochScaler(absMedian: number): (n: number) => number {
  // digit-count buckets: seconds(~1e9) ms(~1e12) micros(~1e15) 100ns-ticks(~1e16+)
  if (absMedian >= 1e16) return (n) => n / 1e4; // 100-ns ticks → ms
  if (absMedian >= 1e14) return (n) => n / 1e3; // microseconds → ms
  if (absMedian >= 1e11) return (n) => n; // already ms
  if (absMedian >= 1e8) return (n) => n * 1e3; // seconds → ms
  return (n) => n; // small numbers: treat as-is (relative time)
}

function sampleValues(rows: Record<string, unknown>[], col: string): unknown[] {
  const out: unknown[] = [];
  for (let i = 0; i < rows.length && out.length < SAMPLE; i++) {
    const v = rows[i][col];
    if (v !== null && v !== undefined && v !== "") out.push(v);
  }
  return out;
}

function asNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

/** Build a ToMs for a column, or null if it doesn't look like a time axis. */
function timeConverterFor(
  rows: Record<string, unknown>[],
  col: string,
): ToMs | null {
  const samples = sampleValues(rows, col);
  if (samples.length < 2) return null;

  // Date-object path (e.g. a source that already produced Date instances).
  const dateCount = samples.filter((s) => s instanceof Date).length;
  if (dateCount >= samples.length * 0.9) {
    return (raw) => (raw instanceof Date ? raw.getTime() : null);
  }

  // Numeric path
  const nums = samples.map(asNumber);
  const numericCount = nums.filter((n) => n !== null).length;
  if (numericCount >= samples.length * 0.9) {
    const finite = nums.filter((n): n is number => n !== null);
    const absMedian = median(finite.map(Math.abs));
    const scale = epochScaler(absMedian);
    return (raw) => {
      const n = asNumber(raw);
      return n === null ? null : scale(n);
    };
  }

  // Date-string path
  const parsedCount = samples.filter(
    (s) => typeof s === "string" && !Number.isNaN(Date.parse(s)),
  ).length;
  if (parsedCount >= samples.length * 0.9) {
    return (raw) => {
      if (raw instanceof Date) return raw.getTime();
      if (typeof raw !== "string") return null;
      const ms = Date.parse(raw);
      return Number.isNaN(ms) ? null : ms;
    };
  }

  return null;
}

function isMonotonicEnough(
  rows: Record<string, unknown>[],
  col: string,
  toMs: ToMs,
): boolean {
  let prev = -Infinity;
  let checked = 0;
  let nonDecreasing = 0;
  for (let i = 0; i < rows.length && checked < SAMPLE; i++) {
    const ms = toMs(rows[i][col]);
    if (ms === null) continue;
    checked++;
    if (ms >= prev) nonDecreasing++;
    prev = ms;
  }
  // Most time series are recorded in order; allow some slop.
  return checked >= 2 && nonDecreasing >= checked * 0.8;
}

interface TimeColumn {
  col: string;
  toMs: ToMs;
}

function detectTimeColumn(table: Table): TimeColumn | null {
  const named = table.columns.filter((c) => TIME_NAME_RE.test(c));
  const ordered = [...named, ...table.columns.filter((c) => !named.includes(c))];

  // Prefer a named, monotonic candidate; then any monotonic candidate; then any.
  let fallback: TimeColumn | null = null;
  for (const col of ordered) {
    const toMs = timeConverterFor(table.rows, col);
    if (!toMs) continue;
    if (isMonotonicEnough(table.rows, col, toMs)) return { col, toMs };
    if (!fallback) fallback = { col, toMs };
  }
  return fallback;
}

// ---------------------------------------------------------------------------
// Series column classification
// ---------------------------------------------------------------------------

function isNumericColumn(rows: Record<string, unknown>[], col: string): boolean {
  const samples = sampleValues(rows, col);
  if (samples.length === 0) return false;
  const numeric = samples.filter((v) => asNumber(v) !== null).length;
  return numeric >= samples.length * 0.9;
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export function tableToSeries(table: Table): TableParseResult {
  const notes: string[] = [];
  if (table.rows.length === 0 || table.columns.length === 0) {
    return { series: [], notes: ["File contained no rows."] };
  }

  const time = detectTimeColumn(table);
  if (!time) {
    return {
      series: [],
      notes: [
        "Could not find a time/timestamp column. Expecting a column named time/timestamp/date or a leading numeric/date column.",
      ],
    };
  }

  const others = table.columns.filter((c) => c !== time.col);
  const numericCols = others.filter((c) => isNumericColumn(table.rows, c));
  const stringCols = others.filter((c) => !numericCols.includes(c));

  // Long format: timestamp, tag(string), value(numeric)
  if (numericCols.length === 1 && stringCols.length >= 1) {
    const tagCol = pickTagColumn(table, stringCols);
    const valueCol = numericCols[0];
    return { series: pivotLong(table, time, tagCol, valueCol), notes };
  }

  // Wide format: each numeric column is its own series.
  if (numericCols.length === 0) {
    return {
      series: [],
      notes: [`No numeric data columns found alongside "${time.col}".`],
    };
  }
  if (stringCols.length > 0) {
    notes.push(`Ignored non-numeric columns: ${stringCols.join(", ")}.`);
  }
  return { series: pivotWide(table, time, numericCols), notes };
}

function pickTagColumn(table: Table, stringCols: string[]): string {
  // The tag column is the string column with the most distinct values.
  let best = stringCols[0];
  let bestCard = -1;
  for (const c of stringCols) {
    const set = new Set<string>();
    for (let i = 0; i < table.rows.length && set.size < 500; i++) {
      const v = table.rows[i][c];
      if (v != null) set.add(String(v));
    }
    if (set.size > bestCard) {
      bestCard = set.size;
      best = c;
    }
  }
  return best;
}

function pivotWide(
  table: Table,
  time: TimeColumn,
  numericCols: string[],
): RawSeries[] {
  const acc = new Map<string, Point[]>();
  for (const c of numericCols) acc.set(c, []);

  for (const row of table.rows) {
    const t = time.toMs(row[time.col]);
    if (t === null) continue;
    for (const c of numericCols) {
      acc.get(c)!.push([t, asNumber(row[c])]);
    }
  }

  return numericCols.map((c) => ({
    id: c,
    rawName: c,
    points: acc.get(c)!,
  }));
}

function pivotLong(
  table: Table,
  time: TimeColumn,
  tagCol: string,
  valueCol: string,
): RawSeries[] {
  const byTag = new Map<string, Point[]>();
  for (const row of table.rows) {
    const t = time.toMs(row[time.col]);
    if (t === null) continue;
    const tag = row[tagCol];
    if (tag == null || tag === "") continue;
    const key = String(tag);
    let arr = byTag.get(key);
    if (!arr) {
      arr = [];
      byTag.set(key, arr);
    }
    arr.push([t, asNumber(row[valueCol])]);
  }

  return [...byTag.entries()].map(([tag, points]) => ({
    id: tag,
    rawName: tag,
    points,
  }));
}

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = nums.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
