"use client";

/**
 * The trend "configure" view: series checkboxes, a live chart preview, and the
 * embed link/options builder. Shared by /upload (after a new file is saved) and
 * /trends/[token] (reopening a saved trend). `shareToken` is null only while a
 * fresh upload is still saving.
 */

import { useEffect, useMemo, useState } from "react";
import type { Dataset } from "@/lib/model/types";
import { selectSeries } from "@/lib/model/select";
import SeriesSelector from "./SeriesSelector";
import TrendView from "./TrendView";

export default function TrendEditor({
  dataset,
  shareToken,
}: {
  dataset: Dataset;
  shareToken: string | null;
}) {
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);
  const [withControls, setWithControls] = useState(false);
  const [withLegend, setWithLegend] = useState(true);
  // Resolve origin after mount to avoid an SSR/client hydration mismatch
  // (window is unavailable during SSR). Reading a browser-only value on mount
  // is the correct use of an effect here.
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOrigin(window.location.origin);
  }, []);

  const total = dataset.series.length;
  const selCount = selected === null ? total : selected.size;
  const isEmpty = selected !== null && selected.size === 0;
  const isSubset = selected !== null && selected.size > 0 && selected.size < total;

  const previewDataset = useMemo(
    () => (isSubset ? selectSeries(dataset, [...selected!]) : dataset),
    [dataset, isSubset, selected],
  );

  const embedUrl = useMemo(() => {
    if (!shareToken || !origin || isEmpty) return "";
    let url = `${origin}/embed?t=${shareToken}`;
    if (isSubset) {
      const names = dataset.series
        .filter((s) => selected!.has(s.id))
        .map((s) => encodeURIComponent(s.rawName));
      url += `&series=${names.join(",")}`;
    }
    if (withControls) url += "&controls=1";
    if (!withLegend) url += "&legend=0";
    return url;
  }, [dataset, shareToken, origin, isEmpty, isSubset, selected, withControls, withLegend]);

  return (
    <>
      <SeriesSelector dataset={dataset} selected={selected} onChange={setSelected} />

      <div
        style={{
          height: 460,
          border: "1px solid var(--panel-border)",
          borderRadius: 10,
          overflow: "hidden",
        }}
      >
        {isEmpty ? (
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
        <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-muted)", fontSize: 12.5 }}>
          {dataset.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}

      {!shareToken ? (
        <div
          style={{
            border: "1px solid var(--panel-border)",
            borderRadius: 10,
            padding: 16,
            background: "var(--panel)",
            fontSize: 13,
            color: "var(--text-muted)",
          }}
        >
          Saving trend…
        </div>
      ) : (
        <>
          <EmbedBox
            embedUrl={embedUrl}
            subset={isSubset}
            withControls={withControls}
            withLegend={withLegend}
            onToggleControls={setWithControls}
            onToggleLegend={setWithLegend}
          />
          {embedUrl && (
            <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>
              {isSubset
                ? `Embedding ${selCount} of ${total} series.`
                : "Embedding all series. Uncheck some above to focus the embed."}
            </p>
          )}
        </>
      )}
    </>
  );
}

function EmbedBox({
  embedUrl,
  subset,
  withControls,
  withLegend,
  onToggleControls,
  onToggleLegend,
}: {
  embedUrl: string;
  subset?: boolean;
  withControls: boolean;
  withLegend: boolean;
  onToggleControls: (v: boolean) => void;
  onToggleLegend: (v: boolean) => void;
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
        Anyone with this link can view the graph (no login) until it
        auto-deletes in 3 days. Drop it into your WebIQ HMI as an iframe.
        {subset
          ? " The URL pins the selected series — add more iframes with different ?series= lists to build a multi-panel screen."
          : ""}
      </p>

      <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
        <label style={optLabel}>
          <input
            type="checkbox"
            checked={withControls}
            onChange={(e) => onToggleControls(e.target.checked)}
          />
          Show playback controls (play / speed)
        </label>
        <label style={optLabel}>
          <input
            type="checkbox"
            checked={withLegend}
            onChange={(e) => onToggleLegend(e.target.checked)}
          />
          Show legend
        </label>
      </div>

      <Row label="URL" value={embedUrl} onCopy={() => copy(embedUrl, "url")} copied={copied === "url"} />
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
        style={{ fontSize: 13, color: "var(--accent)", fontWeight: 600 }}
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
      <span style={{ fontSize: 12, color: "var(--text-muted)", width: 48, flexShrink: 0 }}>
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

const optLabel: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  fontSize: 12.5,
  color: "var(--text)",
  cursor: "pointer",
};
