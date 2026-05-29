/**
 * CSV parser. Uses PapaParse with header + dynamic typing, supports an optional
 * "units row" (a non-numeric row right under the header, common in HMI exports),
 * then defers to the shared schema detector for wide/long handling.
 */

import Papa from "papaparse";
import type { ParseResult, RawSeries } from "../model/types";
import { normalizeUnit } from "../model/units";
import { tableToSeries, type Table } from "../schema/detect";

export async function parseCsv(file: File): Promise<ParseResult> {
  const { data, columns } = await runPapa(file);

  const notes: string[] = [];
  let rows = data;
  let unitRow: Record<string, unknown> | null = null;

  // Detect an optional units row: the first data row is entirely non-numeric
  // while the next row has numeric values.
  if (rows.length >= 2 && isAllNonNumeric(rows[0]) && hasNumeric(rows[1])) {
    unitRow = rows[0];
    rows = rows.slice(1);
    notes.push("Detected a units row beneath the header.");
  }

  const table: Table = { columns, rows };
  const { series, notes: detectNotes } = tableToSeries(table);
  notes.push(...detectNotes);

  // Attach units from the units row (wide format: series id === column name).
  if (unitRow) applyUnitRow(series, unitRow);

  return {
    sourceName: file.name,
    sourceType: "csv",
    series,
    notes,
  };
}

interface PapaOut {
  data: Record<string, unknown>[];
  columns: string[];
}

function runPapa(file: File): Promise<PapaOut> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      // Keep everything as strings; we coerce numbers/dates ourselves in the
      // schema detector. (dynamicTyping silently turns ISO timestamps into Date
      // objects, which broke time-column detection.)
      dynamicTyping: false,
      skipEmptyLines: "greedy",
      complete: (res) => {
        const columns = res.meta.fields ?? [];
        resolve({ data: res.data, columns });
      },
      error: (err: unknown) =>
        reject(err instanceof Error ? err : new Error(String(err))),
    });
  });
}

function isAllNonNumeric(row: Record<string, unknown>): boolean {
  const vals = Object.values(row).filter((v) => v !== null && v !== "");
  if (vals.length === 0) return false;
  return vals.every((v) => !isNumericValue(v));
}

function isNumericValue(v: unknown): boolean {
  if (typeof v === "number") return Number.isFinite(v);
  if (typeof v === "string" && v.trim() !== "") return Number.isFinite(Number(v));
  return false;
}

function hasNumeric(row: Record<string, unknown>): boolean {
  return Object.values(row).some(isNumericValue);
}

function applyUnitRow(
  series: RawSeries[],
  unitRow: Record<string, unknown>,
): void {
  for (const s of series) {
    const raw = unitRow[s.id];
    if (raw == null) continue;
    const unit = normalizeUnit(String(raw));
    if (unit) s.unit = unit;
  }
}
