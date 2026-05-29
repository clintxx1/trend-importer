"use client";

import Link from "next/link";
import { useState } from "react";
import type { Dataset } from "@/lib/model/types";
import { parseFile } from "@/lib/parsers";
import { createClient } from "@/lib/supabase/client";
import { createTrend } from "./actions";
import FileDropzone from "@/components/FileDropzone";
import TrendEditor from "@/components/TrendEditor";
import TrendGlyph from "@/components/TrendGlyph";

const MAX_BYTES = 50 * 1024 * 1024; // Supabase free-tier per-file limit

export default function UploadPage() {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    if (file.size > MAX_BYTES) {
      setError(
        `That file is ${(file.size / 1048576).toFixed(1)} MB — the limit is 50 MB.`,
      );
      return;
    }
    setBusy(true);
    try {
      const ds = await parseFile(file);
      setDataset(ds);
      setShareToken(null);
      const token = await saveTrend(file, ds);
      setShareToken(token);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setDataset(null);
    setShareToken(null);
    setError(null);
  }

  return (
    <main
      style={{
        maxWidth: 1100,
        margin: "0 auto",
        padding: "24px 20px 48px",
        display: "flex",
        flexDirection: "column",
        gap: 20,
      }}
    >
      <nav style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Link href="/dashboard" style={backLink}>
          <span aria-hidden style={{ fontSize: 15, lineHeight: 1 }}>←</span>
          Dashboard
        </Link>
        <form action="/auth/signout" method="post" style={{ marginLeft: "auto" }}>
          <button type="submit" style={signOutBtn}>
            Sign out
          </button>
        </form>
      </nav>

      <header
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          padding: "20px 22px",
          borderRadius: 14,
          border: "1px solid var(--panel-border)",
          background:
            "linear-gradient(120deg, rgba(0,166,214,0.10), rgba(0,166,214,0.02) 60%, transparent)",
        }}
      >
        <span
          aria-hidden
          style={{
            flexShrink: 0,
            width: 46,
            height: 46,
            borderRadius: 12,
            background: "#fff",
            border: "1px solid var(--panel-border)",
            display: "grid",
            placeItems: "center",
            boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
          }}
        >
          <TrendGlyph />
        </span>
        <div style={{ minWidth: 0 }}>
          <h1
            style={{
              fontSize: 24,
              fontWeight: 800,
              margin: 0,
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            New trend
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: "var(--accent)",
                background: "rgba(0,166,214,0.1)",
                border: "1px solid rgba(0,166,214,0.25)",
                borderRadius: 999,
                padding: "2px 9px",
              }}
            >
              auto-deletes in 3 days
            </span>
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: 14, margin: "4px 0 0" }}>
            Upload a JSON, CSV, or SQLite file to preview it as a WebIQ-style trend
            widget, then embed the graph-only view in an iframe — viewable from
            any browser via its share link.
          </p>
        </div>
      </header>

      {!dataset && (
        <>
          <FileDropzone onFile={handleFile} disabled={busy} />
          <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: 0, textAlign: "center" }}>
            Files you&apos;ve already uploaded live on your{" "}
            <Link href="/dashboard" style={{ color: "var(--accent)", fontWeight: 600 }}>
              Dashboard
            </Link>{" "}
            (kept for 3 days). This page is just for adding a new one.
          </p>
        </>
      )}

      {error && (
        <div
          role="alert"
          style={{
            border: "1px solid #f3c2c2",
            background: "#fdeeee",
            color: "var(--danger)",
            borderRadius: 8,
            padding: "12px 14px",
            fontSize: 13,
          }}
        >
          {error}
        </div>
      )}

      {dataset && (
        <>
          <SummaryBar dataset={dataset} onReset={reset} />
          <TrendEditor dataset={dataset} shareToken={shareToken} />
        </>
      )}
    </main>
  );
}

/**
 * Uploads the raw file + parsed Dataset JSON to Supabase Storage (under the
 * user's own folder) and records the trend row. Returns the share token.
 */
async function saveTrend(file: File, ds: Dataset): Promise<string> {
  const supabase = createClient();
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) {
    throw new Error("You must be signed in to save a trend.");
  }
  const userId = userData.user.id;
  const trendId = crypto.randomUUID();
  const ext = (file.name.split(".").pop() || "dat").toLowerCase();
  const rawKey = `${userId}/${trendId}.${ext}`;
  const parsedKey = `${userId}/${trendId}.json`;

  const rawUp = await supabase.storage
    .from("trends-raw")
    .upload(rawKey, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });
  if (rawUp.error) throw new Error(`Upload failed: ${rawUp.error.message}`);

  const parsedBlob = new Blob([JSON.stringify(ds)], {
    type: "application/json",
  });
  const parsedUp = await supabase.storage
    .from("trends-parsed")
    .upload(parsedKey, parsedBlob, {
      contentType: "application/json",
      upsert: false,
    });
  if (parsedUp.error) throw new Error(`Upload failed: ${parsedUp.error.message}`);

  const res = await createTrend({
    id: trendId,
    name: ds.sourceName,
    sourceType: ds.sourceType,
    filePath: rawKey,
    parsedPath: parsedKey,
    byteSize: file.size,
    seriesCount: ds.series.length,
    summary: {
      name: ds.sourceName,
      seriesCount: ds.series.length,
      units: [...new Set(ds.series.map((s) => s.unit || ""))],
      timeRange: ds.timeRange,
    },
  });
  if (!res.ok) throw new Error(res.error);
  return res.token;
}

function SummaryBar({
  dataset,
  onReset,
}: {
  dataset: Dataset;
  onReset: () => void;
}) {
  const totalPoints = dataset.series.reduce((n, s) => n + s.stats.count, 0);
  const units = [...new Set(dataset.series.map((s) => s.unit || "—"))].join(", ");
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 16,
        flexWrap: "wrap",
        fontSize: 13,
        color: "var(--text-muted)",
      }}
    >
      <strong style={{ color: "var(--text)" }}>{dataset.sourceName}</strong>
      <span>{dataset.series.length} series</span>
      <span>{totalPoints.toLocaleString()} points</span>
      <span>units: {units}</span>
      <button
        onClick={onReset}
        style={{
          marginLeft: "auto",
          border: "1px solid var(--panel-border)",
          background: "#fff",
          borderRadius: 6,
          padding: "6px 12px",
          fontSize: 13,
          cursor: "pointer",
          color: "var(--text)",
        }}
      >
        Upload another
      </button>
    </div>
  );
}

const signOutBtn: React.CSSProperties = {
  border: "1px solid var(--panel-border)",
  background: "#fff",
  borderRadius: 8,
  padding: "6px 12px",
  fontSize: 13,
  cursor: "pointer",
  color: "var(--text)",
};

const backLink: React.CSSProperties = {
  alignSelf: "flex-start",
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  fontSize: 13,
  fontWeight: 600,
  color: "var(--text-muted)",
  border: "1px solid var(--panel-border)",
  borderRadius: 8,
  padding: "5px 12px",
  background: "#fff",
};
