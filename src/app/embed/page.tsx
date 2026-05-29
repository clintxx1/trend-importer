"use client";

import { useEffect, useState } from "react";
import type { Dataset } from "@/lib/model/types";
import { selectSeries } from "@/lib/model/select";
import TrendView from "@/components/TrendView";

type State =
  | { phase: "loading" }
  | { phase: "ready"; dataset: Dataset }
  | { phase: "empty"; message: string };

export default function EmbedPage() {
  const [state, setState] = useState<State>({ phase: "loading" });
  // ?legend=0 hides the legend rail (useful for narrow iframes).
  const [showLegend, setShowLegend] = useState(true);
  // Interactivity (clickable legend + wheel-zoom) is on by default; ?interactive=0 disables.
  const [interactive, setInteractive] = useState(true);
  // ?controls=1 shows the play/pause + speed + seek bar (off by default).
  const [showControls, setShowControls] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Read params from the URL directly (avoids the useSearchParams Suspense
      // requirement and keeps this a pure client read).
      const params = new URLSearchParams(window.location.search);
      setShowLegend(params.get("legend") !== "0");
      setInteractive(params.get("interactive") !== "0");
      setShowControls(params.get("controls") === "1");
      const token = params.get("t");

      if (!token) {
        if (!cancelled)
          setState({
            phase: "empty",
            message: "Missing trend link. Upload a file, then use its embed URL.",
          });
        return;
      }

      let res: Response;
      try {
        res = await fetch(`/api/embed/${encodeURIComponent(token)}`);
      } catch {
        if (!cancelled)
          setState({ phase: "empty", message: "Couldn't load this trend." });
        return;
      }
      if (cancelled) return;

      if (res.status === 410) {
        setState({ phase: "empty", message: "This trend has expired." });
        return;
      }
      if (!res.ok) {
        setState({ phase: "empty", message: "Trend not found." });
        return;
      }

      const ds = (await res.json()) as Dataset;
      if (cancelled) return;

      // ?series=Tag1,Tag2 filters to specific tags (matched by name/id).
      const raw = params.get("series");
      const keys = raw
        ? raw.split(",").map((k) => decodeURIComponent(k.trim())).filter(Boolean)
        : null;
      setState({ phase: "ready", dataset: selectSeries(ds, keys) });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div
      className="embed-root"
      style={{ position: "fixed", inset: 0, background: "var(--bg)" }}
    >
      {state.phase === "ready" ? (
        <TrendView
          dataset={state.dataset}
          mode="embed"
          showControls={showControls}
          showLegend={showLegend}
          interactive={interactive}
        />
      ) : (
        <div
          style={{
            height: "100%",
            display: "grid",
            placeItems: "center",
            padding: 24,
            textAlign: "center",
            color: "var(--text-muted)",
            fontSize: 13,
          }}
        >
          {state.phase === "loading" ? "Loading…" : state.message}
        </div>
      )}
    </div>
  );
}
