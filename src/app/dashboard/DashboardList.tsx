"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { deleteTrend } from "./actions";

export interface TrendRow {
  id: string;
  name: string;
  series_count: number;
  created_at: string;
  expires_at: string;
  share_token: string;
}

export default function DashboardList({ trends }: { trends: TrendRow[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {trends.map((t) => (
        <Row key={t.id} trend={t} />
      ))}
    </div>
  );
}

function Row({ trend }: { trend: TrendRow }) {
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  // Relative href avoids a hydration mismatch (no window during SSR); the
  // browser resolves it to an absolute URL when opened.
  const embedPath = `/embed?t=${trend.share_token}`;

  const copy = () => {
    const absolute = `${window.location.origin}${embedPath}`;
    void navigator.clipboard.writeText(absolute).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const confirmDelete = () => {
    setConfirming(false);
    startTransition(() => deleteTrend(trend.id));
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "14px 16px",
        border: "1px solid var(--panel-border)",
        borderRadius: 10,
        background: "var(--panel)",
        flexWrap: "wrap",
        opacity: pending ? 0.5 : 1,
      }}
    >
      <div style={{ minWidth: 0, flex: "1 1 220px" }}>
        <div
          style={{
            fontWeight: 600,
            fontSize: 14,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {trend.name}
        </div>
        <div
          style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}
          suppressHydrationWarning
        >
          {trend.series_count} series · {formatRemaining(trend.expires_at)}
        </div>
      </div>

      <Link href={`/trends/${trend.share_token}`} style={btn}>
        Configure
      </Link>
      <a
        href={embedPath}
        target="_blank"
        rel="noreferrer"
        style={{ fontSize: 13, color: "var(--accent)", fontWeight: 600 }}
      >
        Open ↗
      </a>
      <button onClick={copy} style={btn}>
        {copied ? "Copied!" : "Copy embed"}
      </button>
      <button
        onClick={() => setConfirming(true)}
        disabled={pending}
        style={{ ...btn, color: "var(--danger)", borderColor: "#f0c9c9" }}
      >
        {pending ? "Deleting…" : "Delete"}
      </button>

      {confirming && (
        <ConfirmModal
          name={trend.name}
          onCancel={() => setConfirming(false)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}

function ConfirmModal({
  name,
  onCancel,
  onConfirm,
}: {
  name: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  // Close on Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Delete ${name}`}
      onClick={onCancel}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(20,24,28,0.45)",
        display: "grid",
        placeItems: "center",
        zIndex: 50,
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 380,
          background: "#fff",
          border: "1px solid var(--panel-border)",
          borderRadius: 12,
          padding: 22,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          boxShadow: "0 12px 40px rgba(0,0,0,0.18)",
        }}
      >
        <div style={{ fontSize: 16, fontWeight: 700 }}>Delete this trend?</div>
        <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-muted)", lineHeight: 1.5 }}>
          <strong style={{ color: "var(--text)" }}>{name}</strong>&nbsp;and its embed
          link will be permanently removed. This can&apos;t be undone.
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 4 }}>
          <button onClick={onCancel} style={btn} autoFocus>
            Cancel
          </button>
          <button
            onClick={onConfirm}
            style={{
              border: "1px solid var(--danger)",
              background: "var(--danger)",
              color: "#fff",
              borderRadius: 7,
              padding: "7px 14px",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

const btn: React.CSSProperties = {
  border: "1px solid var(--panel-border)",
  background: "#fff",
  borderRadius: 7,
  padding: "7px 12px",
  fontSize: 13,
  cursor: "pointer",
  color: "var(--text)",
  flexShrink: 0,
};

function formatRemaining(expiresAt: string): string {
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return "expired";
  const h = Math.floor(ms / 3_600_000);
  if (h >= 24) return `expires in ${Math.floor(h / 24)}d ${h % 24}h`;
  if (h >= 1) return `expires in ${h}h`;
  return `expires in ${Math.max(1, Math.floor(ms / 60_000))}m`;
}
