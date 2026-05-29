/**
 * Deterministic per-series color assignment. Colors are picked per series (not
 * per unit) so multiple series on the same axis stay distinguishable, matching
 * the WebIQ trend widget's distinct line colors.
 */

// A light-theme-friendly, reasonably color-blind-aware palette. 18 entries so
// datasets with many tags (the WebIQ sample has 13) stay distinct without the
// palette wrapping onto an already-used color.
const PALETTE = [
  "#e6007e", // magenta (WebIQ-ish)
  "#1f3a93", // deep blue
  "#b5b800", // olive/yellow
  "#e8730c", // orange
  "#0aa1a1", // teal
  "#7b3fb5", // purple
  "#2e8b2e", // green
  "#c0392b", // red
  "#1b9ce6", // sky blue
  "#b56b00", // brown
  "#d63aa0", // pink
  "#5a6b7b", // slate
  "#16a085", // sea green
  "#8e44ad", // violet
  "#d4a000", // gold
  "#2c3e7a", // indigo
  "#c0397b", // rose
  "#6b8e23", // moss
];

export function colorForIndex(i: number): string {
  return PALETTE[i % PALETTE.length];
}

export function palette(): readonly string[] {
  return PALETTE;
}
