/// <reference lib="webworker" />
/**
 * Reads an uploaded SQLite file with sql.js (WASM) off the main thread, then
 * delegates extraction to the pure parseDatabase() core. The .wasm is served
 * from /public/sql-wasm.wasm (see scripts/copy-wasm.mjs); a root-absolute
 * locateFile is the only reliable resolution inside a worker.
 */

import initSqlJs from "sql.js";
import type { RawSeries } from "../lib/model/types";
import { parseDatabase } from "../lib/parsers/sqliteCore";

interface WorkerRequest {
  buffer: ArrayBuffer;
}
interface WorkerSuccess {
  ok: true;
  series: RawSeries[];
  notes: string[];
}
interface WorkerFailure {
  ok: false;
  error: string;
}

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  try {
    const SQL = await initSqlJs({ locateFile: () => "/sql-wasm.wasm" });
    const db = new SQL.Database(new Uint8Array(e.data.buffer));
    try {
      const { series, notes } = parseDatabase(db);
      const msg: WorkerSuccess = { ok: true, series, notes };
      self.postMessage(msg);
    } finally {
      db.close();
    }
  } catch (err) {
    const msg: WorkerFailure = {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
    self.postMessage(msg);
  }
};
