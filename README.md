# Trend Importer

A small Next.js app that turns an uploaded data file into a **WebIQ-style trend
widget** — a scrolling, multi-axis time-series chart — meant to be embedded as an
`<iframe>` inside a WebIQ HMI (or anywhere).

Everything runs **client-side**: files are parsed in the browser, the dataset
lives in IndexedDB for the session, and there is **no backend or database**.
Deploys for free on Vercel.

## What it does

- **Upload** JSON, CSV, or SQLite — including **WebIQ recorder** databases
  (`_RecorderItems` / `_RecorderData`).
- **Dynamic schema**: auto-detects the time column, numeric series, and a unit
  per series from column/tag names (`Gas_Supply_PSI`, `Tank Level (in)`, a units
  row, …). Supports both wide (`time, a, b, …`) and long (`time, tag, value`)
  layouts.
- **One Y-axis per unit** (PSI, BBL, in, %, …), stacked like the WebIQ widget.
- **Live replay**: the chart auto-scrolls a moving time window to mimic a live
  feed. Dense series (300k+ points) are LTTB-downsampled so playback stays smooth.
  Manually zoom/pan and the replay keeps your zoom level instead of resetting.
- **Interactive embed**: click a legend key to hide/show that line, and
  mouse-wheel to zoom — all inside the iframe. (Disable via `?interactive=0`.)
- **Graph-only embed view** with a legend rail of live values.

## Pages

| Route      | Purpose                                                                 |
| ---------- | ----------------------------------------------------------------------- |
| `/upload`  | Drag-and-drop a file, preview it with replay controls, copy embed link. |
| `/embed`   | Graph-only view for iframes. Reads `?id=<datasetId>` from the URL.      |

`/upload` writes the normalized dataset to IndexedDB and links to
`/embed?id=…`. Both pages must run in the **same browser** (the data never
leaves it). The data is wiped when a new browser session starts.

Embed URL params:
- `?id=<datasetId>` — which dataset to show (falls back to the most recent).
- `?series=Tag1,Tag2` — show only these tags (matched by tag name; URL-encoded,
  comma-separated). Omit to show all. Use different `series=` lists across
  several iframes to build a multi-panel screen from one upload. On `/upload`,
  tick the series you want and this list is generated into the embed URL for you.
- `?legend=0` — hide the legend rail (for narrow iframes).
- `?interactive=0` — lock the view (no legend toggle, no wheel-zoom); just the
  auto-scrolling graph.

## Develop

```bash
npm install      # also copies sql.js wasm into public/ (postinstall)
npm run dev      # http://localhost:3000
```

Verify the parsing pipeline against a sample (expects a sample at
`samples/Exxon_Trending.sqlite`):

```bash
npx tsx scripts/verify-parse.mts
```

## Deploy (Vercel)

Push to a Git repo and import into Vercel — no env vars required. To restrict
which sites may embed `/embed`, set `EMBED_FRAME_ANCESTORS` to your HMI
origin(s), e.g. `https://hmi.example.com` (defaults to `*`).

## Stack

Next.js (App Router) · ECharts (multi-axis + dataZoom replay) · sql.js (SQLite
in a Web Worker) · PapaParse (CSV) · idb (IndexedDB).

## Notes / limitations

- SQLite is read in a Web Worker via sql.js; the `.wasm` is served from
  `/public/sql-wasm.wasm`. Only the uploaded file is read — a separate WebIQ
  `-wal` file is not applied, so upload a closed/checkpointed copy.
- NULL recorder rows (no-data periods / recorder restarts) are skipped and the
  line is drawn continuously across them (`connectNulls`).
