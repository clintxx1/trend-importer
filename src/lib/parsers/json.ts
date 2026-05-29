/**
 * JSON parser. Accepts two shapes:
 *   1. Array of row objects: [{ time, tagA, tagB, … }, …]  → schema detection.
 *   2. Pre-shaped series:    { series: [{ name, unit?, points: [[t,v]|{t,v}] }] }
 */

import type { ParseResult, Point, RawSeries } from "../model/types";
import { normalizeUnit } from "../model/units";
import { tableToSeries, type Table } from "../schema/detect";

export async function parseJson(file: File): Promise<ParseResult> {
  const text = await file.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (e) {
    throw new Error(
      `Invalid JSON: ${e instanceof Error ? e.message : String(e)}`,
    );
  }

  const notes: string[] = [];

  // Shape 2: explicit series list.
  const seriesList = extractSeriesList(json);
  if (seriesList) {
    return {
      sourceName: file.name,
      sourceType: "json",
      series: seriesList,
      notes,
    };
  }

  // Shape 1: array of row objects → table.
  const rows = asRowArray(json);
  if (!rows) {
    throw new Error(
      "Unsupported JSON shape. Expected an array of row objects, or { series: [...] }.",
    );
  }

  const columns = collectColumns(rows);
  const table: Table = { columns, rows };
  const { series, notes: detectNotes } = tableToSeries(table);
  notes.push(...detectNotes);

  return { sourceName: file.name, sourceType: "json", series, notes };
}

function extractSeriesList(json: unknown): RawSeries[] | null {
  if (
    typeof json !== "object" ||
    json === null ||
    !("series" in json) ||
    !Array.isArray((json as { series: unknown }).series)
  ) {
    return null;
  }
  const raw = (json as { series: unknown[] }).series;
  const out: RawSeries[] = [];
  raw.forEach((entry, i) => {
    if (typeof entry !== "object" || entry === null) return;
    const e = entry as Record<string, unknown>;
    const name = String(e.name ?? e.id ?? e.label ?? `series_${i}`);
    const points = normalizePoints(e.points ?? e.data ?? e.values);
    if (points.length === 0) return;
    const unitRaw = e.unit ?? e.units;
    out.push({
      id: String(e.id ?? name),
      rawName: name,
      unit: unitRaw ? normalizeUnit(String(unitRaw)) || undefined : undefined,
      points,
    });
  });
  return out.length ? out : null;
}

function normalizePoints(raw: unknown): Point[] {
  if (!Array.isArray(raw)) return [];
  const out: Point[] = [];
  for (const p of raw) {
    if (Array.isArray(p) && p.length >= 2) {
      const t = toMs(p[0]);
      if (t === null) continue;
      out.push([t, toNum(p[1])]);
    } else if (typeof p === "object" && p !== null) {
      const o = p as Record<string, unknown>;
      const t = toMs(o.t ?? o.time ?? o.timestamp ?? o.x ?? o.date);
      if (t === null) continue;
      out.push([t, toNum(o.v ?? o.value ?? o.y)]);
    }
  }
  return out;
}

function toMs(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) {
    // Heuristic epoch scaling for numeric timestamps.
    const a = Math.abs(v);
    if (a >= 1e16) return v / 1e4;
    if (a >= 1e14) return v / 1e3;
    if (a >= 1e11) return v;
    if (a >= 1e8) return v * 1e3;
    return v;
  }
  if (typeof v === "string") {
    const n = Number(v);
    if (Number.isFinite(n)) return toMs(n);
    const ms = Date.parse(v);
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

function toNum(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function asRowArray(json: unknown): Record<string, unknown>[] | null {
  if (Array.isArray(json) && json.every((r) => typeof r === "object")) {
    return json as Record<string, unknown>[];
  }
  // { data: [...] } / { rows: [...] } wrappers
  if (typeof json === "object" && json !== null) {
    for (const key of ["data", "rows", "records"]) {
      const v = (json as Record<string, unknown>)[key];
      if (Array.isArray(v) && v.every((r) => typeof r === "object")) {
        return v as Record<string, unknown>[];
      }
    }
  }
  return null;
}

function collectColumns(rows: Record<string, unknown>[]): string[] {
  const cols = new Set<string>();
  for (let i = 0; i < rows.length && i < 200; i++) {
    for (const k of Object.keys(rows[i])) cols.add(k);
  }
  return [...cols];
}
