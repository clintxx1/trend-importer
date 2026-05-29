/**
 * Client-side entry for SQLite files. Reads the file into an ArrayBuffer and
 * hands it to a Web Worker (sql.js + WASM) so the ~300k-row parse never blocks
 * the UI thread. Returns the format-agnostic ParseResult.
 */

import type { ParseResult, RawSeries } from "../model/types";

interface WorkerSuccess {
  ok: true;
  series: RawSeries[];
  notes: string[];
}
interface WorkerFailure {
  ok: false;
  error: string;
}
type WorkerResponse = WorkerSuccess | WorkerFailure;

export async function parseSqlite(file: File): Promise<ParseResult> {
  const buffer = await file.arrayBuffer();

  const worker = new Worker(
    new URL("../../workers/sqlite.worker.ts", import.meta.url),
  );

  try {
    const result = await new Promise<WorkerResponse>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<WorkerResponse>) => resolve(e.data);
      worker.onerror = (e) =>
        reject(new Error(e.message || "SQLite worker failed to load."));
      // Transfer the buffer to avoid a copy.
      worker.postMessage({ buffer }, [buffer]);
    });

    if (!result.ok) throw new Error(result.error);

    return {
      sourceName: file.name,
      sourceType: "sqlite",
      series: result.series,
      notes: result.notes,
    };
  } finally {
    worker.terminate();
  }
}
