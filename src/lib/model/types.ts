/**
 * The normalized data model that every parser (CSV / JSON / SQLite) produces and
 * every consumer (chart, replay, storage) reads. This is the single contract for
 * the app — keep it stable.
 *
 * All timestamps are epoch milliseconds.
 */

export type Millis = number;

/** One sample. `value === null` marks a recorder gap so the line breaks there. */
export type Point = [t: Millis, value: number | null];

/** Per-series display ranges / warning thresholds (from WebIQ recorder metadata). */
export interface SeriesDisplay {
  min?: number;
  max?: number;
  trendMin?: number;
  trendMax?: number;
  warnMin?: number;
  warnMax?: number;
  prewarnMin?: number;
  prewarnMax?: number;
}

export interface SeriesStats {
  count: number;
  vMin: number;
  vMax: number;
  tMin: Millis;
  tMax: Millis;
}

export interface Series {
  /** Stable key — e.g. WebIQ recorder_item_id or the CSV/JSON column name. */
  id: string;
  /** Human-friendly label shown in the legend ("Gas Supply PSI"). */
  name: string;
  /** Original tag/column text, before cleanup. */
  rawName: string;
  /** Normalized unit: 'PSI' | 'BBL' | 'in' | '%' | '' (unitless), etc. */
  unit: string;
  /** Line color, assigned from the palette. */
  color: string;
  /** Full-resolution samples, sorted ascending by time; may contain null gaps. */
  points: Point[];
  /** LTTB-downsampled tier (~2-4k pts) for fast full-range rendering. */
  preview?: Point[];
  display?: SeriesDisplay;
  stats: SeriesStats;
}

/** One distinct unit → one Y-axis on the chart. */
export interface UnitGroup {
  unit: string;
  /** Index into the chart's yAxis array. */
  axisIndex: number;
  /** Axis label/line color. */
  color: string;
  /** Resolved axis scale (from display metadata when available, else data). */
  min?: number;
  max?: number;
  seriesIds: string[];
}

export interface ReplaySettings {
  /** Width of the moving time window, in ms. */
  windowMs: number;
  /** Playback speed multiplier relative to real elapsed time. */
  speed: number;
}

export interface Dataset {
  /** UUID; the IndexedDB key. */
  id: string;
  /** Uploaded file name. */
  sourceName: string;
  sourceType: "json" | "csv" | "sqlite";
  /** Epoch ms when this dataset was created (stamped by the caller). */
  createdAt: number;
  timeRange: { start: Millis; end: Millis };
  series: Series[];
  unitGroups: UnitGroup[];
  replay: ReplaySettings;
  /** Non-fatal notes surfaced to the user (e.g. WAL warning, dropped columns). */
  notes?: string[];
}

/** Raw, pre-normalization shape that the format-specific parsers emit. */
export interface RawSeries {
  id: string;
  rawName: string;
  /** Optional unit hint the parser already resolved (e.g. from a SQLite alias). */
  unit?: string;
  points: Point[];
  display?: SeriesDisplay;
}

export interface ParseResult {
  sourceName: string;
  sourceType: Dataset["sourceType"];
  series: RawSeries[];
  notes?: string[];
}
