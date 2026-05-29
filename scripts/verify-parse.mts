/**
 * Node verification of the parsing pipeline (run with: npx tsx scripts/verify-parse.mts).
 * Exercises the SQLite core against the real sample, plus the wide/long table
 * detector with synthetic data. Not part of the build — a dev sanity check.
 */
import { readFileSync } from "node:fs";
import initSqlJs from "sql.js";
import { parseDatabase } from "../src/lib/parsers/sqliteCore.ts";
import { normalize } from "../src/lib/model/normalize.ts";
import { tableToSeries } from "../src/lib/schema/detect.ts";

function ok(cond: boolean, msg: string) {
  console.log(`${cond ? "✓" : "✗ FAIL"}  ${msg}`);
  if (!cond) process.exitCode = 1;
}

// ---- SQLite (WebIQ) ----
const SQL = await initSqlJs();
const buf = readFileSync(new URL("../samples/Exxon_Trending.sqlite", import.meta.url));
const db = new SQL.Database(new Uint8Array(buf));
const { series, notes } = parseDatabase(db);
db.close();

console.log("\n=== SQLite (WebIQ) ===");
console.log(`series: ${series.length}`);
ok(series.length >= 10, "extracted at least 10 value series");

const ds = normalize({
  sourceName: "Exxon_Trending.sqlite",
  sourceType: "sqlite",
  series,
  notes,
});

console.log(`normalized series: ${ds.series.length}`);
console.log(`unit groups: ${ds.unitGroups.map((g) => `${g.unit || "—"}(${g.seriesIds.length})`).join(", ")}`);
console.log(`time range: ${new Date(ds.timeRange.start).toISOString()} → ${new Date(ds.timeRange.end).toISOString()}`);

const gas = ds.series.find((s) => s.rawName.includes("Gas_Supply"));
ok(!!gas, "found Gas_Supply series");
ok(gas?.unit === "PSI", `Gas_Supply unit is PSI (got ${gas?.unit})`);
ok(!!gas?.preview && gas.preview.length <= 5000, `Gas_Supply has a downsampled preview (${gas?.preview?.length} pts from ${gas?.points.length})`);
ok((gas?.points.length ?? 0) > 100000, `Gas_Supply retains full resolution (${gas?.points.length} pts)`);

const tankPct = ds.series.find((s) => s.rawName.includes("Tank_Percent"));
ok(tankPct?.unit === "%", `Tank_Percent unit is % (got ${tankPct?.unit})`);
const tankIn = ds.series.find((s) => s.rawName.includes("Tank_Inch"));
ok(tankIn?.unit === "in", `Tank_Inch unit is in (got ${tankIn?.unit})`);
const tankBbl = ds.series.find((s) => s.rawName.includes("Tank_BBL"));
ok(tankBbl?.unit === "BBL", `Tank_BBL unit is BBL (got ${tankBbl?.unit})`);

const y2026 = new Date(ds.timeRange.start).getUTCFullYear();
ok(y2026 >= 2020 && y2026 <= 2030, `timestamps decode to a sane year (${y2026})`);

// gaps preserved?
const hasGap = ds.series.some((s) => s.points.some((p) => p[1] === null));
ok(hasGap, "recorder gaps preserved as null points");

// ---- Wide CSV-like table ----
console.log("\n=== Wide table ===");
const wide = tableToSeries({
  columns: ["timestamp", "Pressure (PSI)", "Level (in)"],
  rows: Array.from({ length: 20 }, (_, i) => ({
    timestamp: 1_700_000_000 + i * 60, // seconds
    "Pressure (PSI)": 50 + i,
    "Level (in)": 10 + i * 0.5,
  })),
});
ok(wide.series.length === 2, `wide → 2 series (got ${wide.series.length})`);
const wideNorm = normalize({ sourceName: "w.csv", sourceType: "csv", series: wide.series });
ok(
  wideNorm.series.find((s) => s.rawName.includes("Pressure"))?.unit === "PSI",
  "wide Pressure unit PSI",
);
ok(
  wideNorm.series.find((s) => s.rawName.includes("Level"))?.unit === "in",
  "wide Level unit in",
);
ok(
  new Date(wideNorm.timeRange.start).getUTCFullYear() === 2023,
  `seconds epoch scaled correctly (${new Date(wideNorm.timeRange.start).toISOString()})`,
);

// ---- Long table ----
console.log("\n=== Long table ===");
const long = tableToSeries({
  columns: ["time", "tag", "value"],
  rows: [
    { time: "2024-01-01T00:00:00Z", tag: "A_PSI", value: 1 },
    { time: "2024-01-01T00:01:00Z", tag: "B_in", value: 2 },
    { time: "2024-01-01T00:02:00Z", tag: "A_PSI", value: 3 },
    { time: "2024-01-01T00:03:00Z", tag: "B_in", value: 4 },
  ],
});
ok(long.series.length === 2, `long → 2 series by tag (got ${long.series.length})`);

console.log("\nNotes:", ds.notes);
console.log(process.exitCode ? "\nSOME CHECKS FAILED" : "\nALL CHECKS PASSED");
