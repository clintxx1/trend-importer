/**
 * Parser dispatch: pick a format parser by file extension / content, then
 * normalize the result into a Dataset.
 */

import type { Dataset } from "../model/types";
import { normalize } from "../model/normalize";
import { parseCsv } from "./csv";
import { parseJson } from "./json";
import { parseSqlite } from "./sqlite";

export type SupportedExt = "csv" | "json" | "sqlite";

const SQLITE_EXTS = ["sqlite", "sqlite3", "db", "db3", "s3db", "sl3"];

export function detectFormat(file: File): SupportedExt | null {
  const name = file.name.toLowerCase();
  const ext = name.includes(".") ? name.split(".").pop()! : "";
  if (ext === "csv" || ext === "tsv") return "csv";
  if (ext === "json") return "json";
  if (SQLITE_EXTS.includes(ext)) return "sqlite";
  // Fall back to MIME type when the extension is missing/ambiguous.
  if (file.type === "text/csv") return "csv";
  if (file.type === "application/json") return "json";
  return null;
}

export async function parseFile(file: File): Promise<Dataset> {
  const format = detectFormat(file);
  if (!format) {
    throw new Error(
      `Unsupported file type "${file.name}". Upload a .csv, .json, or .sqlite file.`,
    );
  }

  const parsed =
    format === "csv"
      ? await parseCsv(file)
      : format === "json"
        ? await parseJson(file)
        : await parseSqlite(file);

  if (parsed.series.length === 0) {
    const why = parsed.notes?.length ? ` ${parsed.notes.join(" ")}` : "";
    throw new Error(`No plottable series found in "${file.name}".${why}`);
  }

  return normalize(parsed);
}
