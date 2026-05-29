# Trend Importer

A small Next.js app that turns an uploaded data file into a **WebIQ-style trend
widget** — a scrolling, multi-axis time-series chart — meant to be embedded as an
`<iframe>` inside a WebIQ HMI (or anywhere).

Files are parsed in the browser, then stored to **Supabase** (Postgres + Storage)
under your account and shared via an unguessable token, so the embed works on any
machine. Sign-in is **email + password** (no auth emails). Every trend
**auto-deletes after 3 days** (or on demand). Deploys on Vercel.

> **Setup:** see [SETUP.md](./SETUP.md) for the one-time Supabase configuration
> (project, migration, buckets, auth, env vars).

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

| Route        | Auth | Purpose                                                          |
| ------------ | ---- | ---------------------------------------------------------------- |
| `/`          | —    | Landing page.                                                    |
| `/login`     | —    | Email + password sign-in / sign-up.                              |
| `/dashboard` | ✓    | Your trends: open, copy embed link, delete, expiry countdown.    |
| `/upload`    | ✓    | Upload a file, preview, pick series + embed options, copy link.  |
| `/embed`     | —    | Graph-only iframe view. Reads `?t=<shareToken>`.                 |

`/upload` parses client-side, uploads the raw file + parsed dataset to Supabase
Storage, records a `trends` row, and gives you `/embed?t=<token>`. The embed is
public (token-gated) so it renders inside any browser / the WebIQ HMI — no login
to view.

Embed URL params:
- `?t=<shareToken>` — which trend to show (required).
- `?series=Tag1,Tag2` — show only these tags (matched by tag name; URL-encoded,
  comma-separated). Omit to show all. Use different `series=` lists across
  several iframes to build a multi-panel screen from one upload. On `/upload`,
  tick the series you want and this list is generated into the embed URL for you.
- `?legend=0` — hide the legend rail (for narrow iframes).
- `?interactive=0` — lock the view (no legend toggle, no wheel-zoom); just the
  auto-scrolling graph.
- `?controls=1` — show the play/pause + speed + seek bar inside the iframe
  (off by default). The upload page has a checkbox that adds this for you.

## Develop

```bash
npm install      # also copies sql.js wasm into public/ (postinstall)
cp .env.example .env.local   # fill in Supabase keys (see SETUP.md)
npm run dev      # http://localhost:3000
```

Verify the client-side parsing pipeline against a sample (expects a sample at
`samples/Exxon_Trending.sqlite`):

```bash
npx tsx scripts/verify-parse.mts
```

## Deploy (Vercel)

Push to a Git repo and import into Vercel. Set the env vars from `.env.example`
(the two `SUPABASE_SERVICE_ROLE_KEY` / `CRON_SECRET` secrets as
Production/Preview only). The daily TTL cleanup runs via Vercel Cron
(`vercel.json`). Optionally set `EMBED_FRAME_ANCESTORS` to your HMI origin(s) to
restrict who can frame `/embed` (defaults to `*`).

## Stack

Next.js 16 (App Router) · Supabase (Auth · Postgres · Storage) · ECharts
(multi-axis + dataZoom replay) · sql.js (SQLite in a Web Worker) · PapaParse
(CSV). Auth/session via `@supabase/ssr` + `src/proxy.ts`.

## Notes / limitations

- SQLite is read in a Web Worker via sql.js; the `.wasm` is served from
  `/public/sql-wasm.wasm`. Only the uploaded file is read — a separate WebIQ
  `-wal` file is not applied, so upload a closed/checkpointed copy.
- NULL recorder rows (no-data periods / recorder restarts) are skipped and the
  line is drawn continuously across them (`connectNulls`).
