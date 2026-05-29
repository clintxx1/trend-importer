/**
 * Pure SQLite → RawSeries extraction, independent of the Web Worker shell so it
 * can be unit-tested in Node. Handles the WebIQ recorder format and a generic
 * fallback. Takes an already-opened sql.js Database.
 */

import type { Database, SqlValue } from "sql.js";
import type { Point, RawSeries, SeriesDisplay } from "../model/types";
import { extractUnitFromName } from "../model/units";
import { tableToSeries, type Table } from "../schema/detect";

export interface SqliteParseResult {
  series: RawSeries[];
  notes: string[];
}

/** WebIQ tick (100 ns since Unix epoch) → epoch ms. */
const TICKS_PER_MS = 10_000;

export function parseDatabase(db: Database): SqliteParseResult {
  const tables = listTables(db);
  if (tables.includes("_RecorderItems") && tables.includes("_RecorderData")) {
    return parseWebIq(db);
  }
  return parseGeneric(db, tables);
}

function listTables(db: Database): string[] {
  const res = db.exec(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
  );
  if (!res.length) return [];
  return res[0].values.map((r) => String(r[0]));
}

// ---------------------------------------------------------------------------
// WebIQ recorder format
// ---------------------------------------------------------------------------

const METADATA_KEYS: Record<string, keyof SeriesDisplay> = {
  display_min: "min",
  display_max: "max",
  display_trend_min: "trendMin",
  display_trend_max: "trendMax",
  warn_min: "warnMin",
  warn_max: "warnMax",
  prewarn_min: "prewarnMin",
  prewarn_max: "prewarnMax",
};

function parseWebIq(db: Database): SqliteParseResult {
  const notes: string[] = [];

  const items = db.exec(
    "SELECT recorder_item_id, item_alias, property FROM _RecorderItems",
  );
  interface TagInfo {
    valueId?: number;
    metaIds: Map<string, number>;
  }
  const tags = new Map<string, TagInfo>();
  if (items.length) {
    for (const row of items[0].values) {
      const id = Number(row[0]);
      const alias = String(row[1]);
      const property = String(row[2]);
      let info = tags.get(alias);
      if (!info) {
        info = { metaIds: new Map() };
        tags.set(alias, info);
      }
      if (property === "value") info.valueId = id;
      else info.metaIds.set(property, id);
    }
  }

  const series: RawSeries[] = [];
  for (const [alias, info] of tags) {
    if (info.valueId === undefined) continue;
    const points = readSeriesPoints(db, info.valueId);
    if (points.length === 0) continue;

    const display = readDisplay(db, info.metaIds);
    const { unit } = extractUnitFromName(alias);
    series.push({
      id: String(info.valueId),
      rawName: alias,
      unit: unit || undefined,
      points,
      display,
    });
  }

  if (series.length === 0) {
    notes.push("No recorded value series found in the WebIQ recorder tables.");
  }
  notes.push(
    "If values look stale, upload a closed/checkpointed copy of the database (WebIQ -wal data is not applied).",
  );
  return { series, notes };
}

function readSeriesPoints(db: Database, valueId: number): Point[] {
  const stmt = db.prepare(
    "SELECT timestamp, value FROM _RecorderData WHERE recorder_item_id = $id ORDER BY timestamp",
  );
  stmt.bind({ $id: valueId });
  const points: Point[] = [];
  while (stmt.step()) {
    const [ts, value] = stmt.get() as SqlValue[];
    const t = Number(ts) / TICKS_PER_MS;
    if (value === null || value === undefined) {
      points.push([t, null]); // recorder gap marker → line break
    } else {
      const n = Number(value);
      points.push([t, Number.isFinite(n) ? n : null]);
    }
  }
  stmt.free();
  return points;
}

function readDisplay(
  db: Database,
  metaIds: Map<string, number>,
): SeriesDisplay | undefined {
  const display: SeriesDisplay = {};
  let found = false;
  for (const [property, key] of Object.entries(METADATA_KEYS)) {
    const id = metaIds.get(property);
    if (id === undefined) continue;
    const res = db.exec(
      `SELECT value FROM _RecorderData WHERE recorder_item_id = ${id} AND value IS NOT NULL LIMIT 1`,
    );
    if (res.length && res[0].values.length) {
      const n = Number(res[0].values[0][0]);
      if (Number.isFinite(n)) {
        display[key] = n;
        found = true;
      }
    }
  }
  return found ? display : undefined;
}

// ---------------------------------------------------------------------------
// Generic SQLite
// ---------------------------------------------------------------------------

function parseGeneric(db: Database, tables: string[]): SqliteParseResult {
  if (tables.length === 0) {
    return { series: [], notes: ["No tables found in the database."] };
  }

  let best = tables[0];
  let bestCount = -1;
  for (const t of tables) {
    const res = db.exec(`SELECT COUNT(*) FROM "${t}"`);
    const count = res.length ? Number(res[0].values[0][0]) : 0;
    if (count > bestCount) {
      bestCount = count;
      best = t;
    }
  }

  const res = db.exec(`SELECT * FROM "${best}"`);
  if (!res.length) {
    return { series: [], notes: [`Table "${best}" is empty.`] };
  }
  const { columns, values } = res[0];
  const rows: Record<string, unknown>[] = values.map((v) => {
    const obj: Record<string, unknown> = {};
    columns.forEach((c, i) => (obj[c] = v[i]));
    return obj;
  });

  const table: Table = { columns, rows };
  const { series, notes } = tableToSeries(table);
  return { series, notes: [`Read generic SQLite table "${best}".`, ...notes] };
}
