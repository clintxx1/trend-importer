"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Dataset } from "@/lib/model/types";
import TrendEditor from "@/components/TrendEditor";

type State =
  | { phase: "loading" }
  | { phase: "ready"; dataset: Dataset }
  | { phase: "error"; message: string };

export default function TrendConfigurePage() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const [state, setState] = useState<State>({ phase: "loading" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/embed/${encodeURIComponent(token)}`);
        if (cancelled) return;
        if (res.status === 410) {
          setState({ phase: "error", message: "This trend has expired." });
          return;
        }
        if (!res.ok) {
          setState({ phase: "error", message: "Trend not found." });
          return;
        }
        const dataset = (await res.json()) as Dataset;
        if (!cancelled) setState({ phase: "ready", dataset });
      } catch {
        if (!cancelled)
          setState({ phase: "error", message: "Couldn't load this trend." });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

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

      <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>
        {state.phase === "ready" ? state.dataset.sourceName : "Configure trend"}
      </h1>

      {state.phase === "loading" && (
        <p style={{ color: "var(--text-muted)", fontSize: 14 }}>Loading…</p>
      )}
      {state.phase === "error" && (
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
          {state.message}{" "}
          <Link href="/dashboard" style={{ color: "var(--accent)", fontWeight: 600 }}>
            Back to dashboard
          </Link>
        </div>
      )}
      {state.phase === "ready" && (
        <TrendEditor dataset={state.dataset} shareToken={token} />
      )}
    </main>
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
