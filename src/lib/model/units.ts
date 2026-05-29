/**
 * Unit detection + normalization. Units arrive embedded in tag/column names
 * (e.g. "Gas_Supply_PSI", "Tank Level (in)", "Pressure [bar]") or as a units
 * row in a CSV. We extract a candidate token and normalize it to a canonical
 * label so series sharing a unit land on the same Y-axis.
 */

/** Maps lowercased synonyms → canonical unit label. */
const SYNONYMS: Record<string, string> = {
  // pressure
  psi: "PSI",
  psig: "PSI",
  psia: "PSI",
  bar: "bar",
  kpa: "kPa",
  pa: "Pa",
  mpa: "MPa",
  // volume / level
  bbl: "BBL",
  bbls: "BBL",
  barrel: "BBL",
  barrels: "BBL",
  gal: "gal",
  gallon: "gal",
  gallons: "gal",
  l: "L",
  liter: "L",
  liters: "L",
  m3: "m³",
  // length / level
  in: "in",
  inch: "in",
  inches: "in",
  ft: "ft",
  feet: "ft",
  foot: "ft",
  m: "m",
  meter: "m",
  meters: "m",
  mm: "mm",
  cm: "cm",
  // ratio
  "%": "%",
  pct: "%",
  pctg: "%",
  percent: "%",
  percentage: "%",
  // temperature
  c: "°C",
  "°c": "°C",
  degc: "°C",
  celsius: "°C",
  f: "°F",
  "°f": "°F",
  degf: "°F",
  fahrenheit: "°F",
  k: "K",
  // flow / rate
  gpm: "gpm",
  bpd: "BPD",
  scfm: "scfm",
  mcf: "MCF",
  mmcf: "MMCF",
  rpm: "RPM",
  hz: "Hz",
  // electrical
  v: "V",
  volt: "V",
  volts: "V",
  a: "A",
  amp: "A",
  amps: "A",
  ma: "mA",
  kw: "kW",
  kwh: "kWh",
};

/** Tokens that look like units but are too generic to trust as a trailing word. */
const KNOWN_UNIT_TOKENS = new Set(Object.keys(SYNONYMS));

/** Normalize a raw unit token to its canonical label, or "" if unrecognized. */
export function normalizeUnit(raw: string): string {
  const t = raw.trim().toLowerCase();
  if (!t) return "";
  if (SYNONYMS[t]) return SYNONYMS[t];
  // Strip a leading degree symbol variant like "deg c"
  const compact = t.replace(/\s+/g, "");
  if (SYNONYMS[compact]) return SYNONYMS[compact];
  return "";
}

export interface UnitExtraction {
  /** Canonical unit, or "" if none detected. */
  unit: string;
  /** The series name with any unit suffix/parenthetical removed and tidied. */
  cleanName: string;
}

const BRACKET_SUFFIX = /[([{]\s*([^)\]}]+?)\s*[)\]}]\s*$/;

/**
 * Extract a unit from a series/column/tag name and return a tidied display name.
 * Tries, in order: a trailing (parenthetical/bracketed) token, then the last
 * underscore/space-delimited token if it matches a known unit.
 */
export function extractUnitFromName(name: string): UnitExtraction {
  const original = name.trim();

  // 1. Parenthetical/bracketed suffix: "Tank Level (in)", "P [bar]"
  const bracket = original.match(BRACKET_SUFFIX);
  if (bracket) {
    const unit = normalizeUnit(bracket[1]);
    if (unit) {
      const cleanName = tidy(original.replace(BRACKET_SUFFIX, ""));
      return { unit, cleanName };
    }
  }

  // 2. Trailing token after the last underscore or space, if it's a known unit.
  //    Handles "Gas_Supply_PSI", "Tank Inch Level" → we also try the word before
  //    a trailing "Level"/"Full" descriptor (common in HMI tags).
  const tokens = original.split(/[_\s]+/).filter(Boolean);
  if (tokens.length > 1) {
    const last = tokens[tokens.length - 1].toLowerCase();
    if (KNOWN_UNIT_TOKENS.has(last)) {
      const unit = normalizeUnit(last);
      return { unit, cleanName: tidy(tokens.slice(0, -1).join(" ")) };
    }
    // "Tank_Inch_Level" / "Tank_Percent_Full": unit is the 2nd-to-last token,
    // followed by a descriptor word.
    const DESCRIPTORS = new Set(["level", "full", "value", "reading"]);
    if (tokens.length > 2 && DESCRIPTORS.has(last)) {
      const prev = tokens[tokens.length - 2].toLowerCase();
      if (KNOWN_UNIT_TOKENS.has(prev)) {
        const unit = normalizeUnit(prev);
        // keep the descriptor in the name for readability ("Tank Level")
        const kept = [...tokens.slice(0, -2), tokens[tokens.length - 1]];
        return { unit, cleanName: tidy(kept.join(" ")) };
      }
    }
  }

  return { unit: "", cleanName: tidy(original) };
}

/** Turn "RTU38.Gas_Supply" / "tank_level" into "RTU38 Gas Supply" / "Tank Level". */
function tidy(name: string): string {
  return name
    .replace(/[._]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
