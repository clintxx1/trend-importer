"use client";

import { useEffect, useMemo, useState } from "react";
import type { Dataset } from "@/lib/model/types";
import { parseFile } from "@/lib/parsers";
import { selectSeries } from "@/lib/model/select";
import { putDataset, purgeExcept, setMeta } from "@/lib/storage/db";
import { ensureSession } from "@/lib/storage/session";
import FileDropzone from "@/components/FileDropzone";
import SeriesSelector from "@/components/SeriesSelector";
import TrendView from "@/components/TrendView";

export default function UploadPage() {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [baseEmbedUrl, setBaseEmbedUrl] = useState("");
  // null = all series selected (the default).
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);

  useEffect(() => {
    // Wipe any leftover dataset from a previous browser session.
    void ensureSession();
  }, []);

  async function handleFile(file: File) {
    setError(null);
    setParsing(true);
    try {
      const ds = await parseFile(file);
      await putDataset(ds);
      await purgeExcept(ds.id);
      await setMeta("activeId", ds.id);
      setDataset(ds);
      setSelected(null);
      setBaseEmbedUrl(`${window.location.origin}/embed?id=${ds.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setParsing(false);
    }
  }

  const total = dataset?.series.length ?? 0;
  const selCount = selected === null ? total : selected.size;
  const isEmpty = selected !== null && selected.size === 0;
  const isSubset = selected !== null && selected.size > 0 && selected.size < total;

  // Preview reflects the current selection (filtered by series id).
  const previewDataset = useMemo(() => {
    if (!dataset || !isSubset) return dataset;
    return selectSeries(dataset, [...selected!]);
  }, [dataset, isSubset, selected]);

  // Embed URL gets a &series= list of human-readable tag names when a subset
  // is chosen; full selection produces a clean param-free URL.
  const embedUrl = useMemo(() => {
    if (!dataset || !baseEmbedUrl || !isSubset) return baseEmbedUrl;
    const names = dataset.series
      .filter((s) => selected!.has(s.id))
      .map((s) => encodeURIComponent(s.rawName));
    return `${baseEmbedUrl}&series=${names.join(",")}`;
  }, [dataset, baseEmbedUrl, isSubset, selected]);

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
      <header>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>
          Trend Importer
        </h1>
        <p style={{ color: "var(--text-muted)", fontSize: 14, marginTop: 4 }}>
          Upload a JSON, CSV, or SQLite file to preview it as a WebIQ-style trend
          widget, then embed the graph-only view in an iframe.
        </p>
      </header>

      {!dataset && (
        <FileDropzone onFile={handleFile} disabled={parsing} />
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
          <SummaryBar
            dataset={dataset}
            onReset={() => {
              setDataset(null);
              setError(null);
              setBaseEmbedUrl("");
              setSelected(null);
            }}
          />

          <SeriesSelector
            dataset={dataset}
            selected={selected}
            onChange={setSelected}
          />

          <div
            style={{
              height: 460,
              border: "1px solid var(--panel-border)",
              borderRadius: 10,
              overflow: "hidden",
            }}
          >
            {isEmpty || !previewDataset ? (
              <div
                style={{
                  height: "100%",
                  display: "grid",
                  placeItems: "center",
                  color: "var(--text-muted)",
                  fontSize: 13,
                }}
              >
                Select at least one series to preview.
              </div>
            ) : (
              <TrendView dataset={previewDataset} mode="upload" />
            )}
          </div>

          {dataset.notes && dataset.notes.length > 0 && (
            <ul
              style={{
                margin: 0,
                paddingLeft: 18,
                color: "var(--text-muted)",
                fontSize: 12.5,
              }}
            >
              {dataset.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          )}

          <EmbedBox embedUrl={isEmpty ? "" : embedUrl} subset={isSubset} />
          {!isEmpty && (
            <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>
              {isSubset
                ? `Embedding ${selCount} of ${total} series.`
                : "Embedding all series. Uncheck some above to focus the embed."}
            </p>
          )}
        </>
      )}
    </main>
  );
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
      <span>
        {new Date(dataset.timeRange.start).toLocaleString()} →{" "}
        {new Date(dataset.timeRange.end).toLocaleString()}
      </span>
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

function EmbedBox({
  embedUrl,
  subset,
}: {
  embedUrl: string;
  subset?: boolean;
}) {
  const [copied, setCopied] = useState<"url" | "iframe" | null>(null);
  if (!embedUrl) return null;

  const iframeSnippet = `<iframe src="${embedUrl}" style="border:0;width:100%;height:100%" title="Trend"></iframe>`;

  const copy = (text: string, which: "url" | "iframe") => {
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(which);
      setTimeout(() => setCopied(null), 1500);
    });
  };

  return (
    <section
      style={{
        border: "1px solid var(--panel-border)",
        borderRadius: 10,
        padding: 16,
        background: "var(--panel)",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div style={{ fontWeight: 600, fontSize: 14 }}>Embed this trend</div>
      <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: 0 }}>
        The graph-only view lives in this browser session. Open or embed it in
        the same browser. (Closing and reopening the app clears the data.)
        {subset
          ? " The URL pins the selected series — add more iframes with different ?series= lists to build a multi-panel screen."
          : ""}
      </p>

      <Row
        label="URL"
        value={embedUrl}
        onCopy={() => copy(embedUrl, "url")}
        copied={copied === "url"}
      />
      <Row
        label="iframe"
        value={iframeSnippet}
        onCopy={() => copy(iframeSnippet, "iframe")}
        copied={copied === "iframe"}
      />

      <a
        href={embedUrl}
        target="_blank"
        rel="noreferrer"
        style={{
          fontSize: 13,
          color: "var(--accent)",
          fontWeight: 600,
        }}
      >
        Open embed view ↗
      </a>
    </section>
  );
}

function Row({
  label,
  value,
  onCopy,
  copied,
}: {
  label: string;
  value: string;
  onCopy: () => void;
  copied: boolean;
}) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <span
        style={{
          fontSize: 12,
          color: "var(--text-muted)",
          width: 48,
          flexShrink: 0,
        }}
      >
        {label}
      </span>
      <code
        style={{
          flex: 1,
          fontSize: 12,
          fontFamily: "var(--font-mono)",
          background: "#fff",
          border: "1px solid var(--panel-border)",
          borderRadius: 6,
          padding: "6px 8px",
          overflowX: "auto",
          whiteSpace: "nowrap",
        }}
      >
        {value}
      </code>
      <button
        onClick={onCopy}
        style={{
          border: "1px solid var(--panel-border)",
          background: "#fff",
          borderRadius: 6,
          padding: "6px 10px",
          fontSize: 12,
          cursor: "pointer",
          flexShrink: 0,
          color: copied ? "var(--accent)" : "var(--text)",
        }}
      >
        {copied ? "Copied!" : "Copy"}
      </button>
    </div>
  );
}
