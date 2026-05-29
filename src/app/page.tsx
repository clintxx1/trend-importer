import Link from "next/link";

export default function Home() {
  return (
    <main
      style={{
        maxWidth: 860,
        margin: "0 auto",
        padding: "56px 24px 64px",
        display: "flex",
        flexDirection: "column",
        gap: 40,
      }}
    >
      {/* Hero */}
      <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <span
          style={{
            alignSelf: "flex-start",
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: 0.3,
            color: "var(--accent)",
            background: "rgba(0,166,214,0.1)",
            border: "1px solid rgba(0,166,214,0.25)",
            borderRadius: 999,
            padding: "4px 10px",
          }}
        >
          Trend widget for WebIQ &amp; HMI screens
        </span>
        <h1 style={{ fontSize: 36, fontWeight: 800, margin: 0, lineHeight: 1.1 }}>
          Trend Importer
        </h1>
        <p
          style={{
            fontSize: 17,
            lineHeight: 1.55,
            color: "var(--text-muted)",
            margin: 0,
            maxWidth: 640,
          }}
        >
          Drop in a data file and instantly get a live, WebIQ-style trend chart
          you can embed in an <code style={codeStyle}>&lt;iframe&gt;</code>. It
          reads your columns automatically, groups series by unit, and replays
          the data like a live feed — then gives you a share link that works on
          any screen, no login required to view.
        </p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 4, alignItems: "center" }}>
          <Link href="/dashboard" style={primaryBtn}>
            Get started →
          </Link>
          <Link href="/login" style={{ fontSize: 14, fontWeight: 600, color: "var(--accent)" }}>
            Sign in
          </Link>
        </div>
      </section>

      {/* How it works */}
      <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <h2 style={sectionTitle}>How it works</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 14,
          }}
        >
          {STEPS.map((s, i) => (
            <div key={i} style={card}>
              <div style={stepNum}>{i + 1}</div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{s.title}</div>
              <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-muted)", lineHeight: 1.5 }}>
                {s.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Formats + privacy */}
      <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <h2 style={sectionTitle}>What you can upload</h2>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {FORMATS.map((f) => (
            <div key={f.label} style={formatChip}>
              <span style={{ fontWeight: 700 }}>{f.label}</span>
              <span style={{ color: "var(--text-muted)" }}>{f.hint}</span>
            </div>
          ))}
        </div>
        <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)", lineHeight: 1.5 }}>
          Files are parsed in your browser, then stored privately to your account
          and <strong>auto-deleted after 3 days</strong> — or removed instantly
          whenever you choose.
        </p>
      </section>

      <div>
        <Link href="/upload" style={primaryBtn}>
          Get started →
        </Link>
      </div>
    </main>
  );
}

const STEPS = [
  {
    title: "Upload your data",
    body: "Drag in a JSON, CSV, or SQLite file — including WebIQ recorder databases. Columns, units, and time axis are detected automatically.",
  },
  {
    title: "Preview & pick series",
    body: "See the trend chart with one Y-axis per unit, watch it auto-replay, and tick the exact tags you want to show.",
  },
  {
    title: "Embed the graph",
    body: "Copy the graph-only embed link or iframe snippet and drop it into your WebIQ HMI screen. Add more iframes for more panels.",
  },
];

const FORMATS = [
  { label: "SQLite", hint: ".sqlite / WebIQ recorder" },
  { label: "CSV", hint: "wide or long, with units" },
  { label: "JSON", hint: "rows or series arrays" },
];

const codeStyle: React.CSSProperties = {
  fontFamily: "var(--font-mono)",
  fontSize: "0.9em",
  background: "var(--panel)",
  border: "1px solid var(--panel-border)",
  borderRadius: 4,
  padding: "1px 5px",
};

const primaryBtn: React.CSSProperties = {
  display: "inline-block",
  background: "var(--accent)",
  color: "#fff",
  fontWeight: 700,
  fontSize: 15,
  padding: "11px 20px",
  borderRadius: 8,
};

const sectionTitle: React.CSSProperties = {
  fontSize: 13,
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: 0.6,
  color: "var(--text-muted)",
  margin: 0,
};

const card: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 8,
  padding: 18,
  border: "1px solid var(--panel-border)",
  borderRadius: 12,
  background: "var(--panel)",
};

const stepNum: React.CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 999,
  background: "var(--accent)",
  color: "#fff",
  fontWeight: 700,
  fontSize: 14,
  display: "grid",
  placeItems: "center",
};

const formatChip: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 2,
  padding: "10px 16px",
  border: "1px solid var(--panel-border)",
  borderRadius: 10,
  fontSize: 13,
  minWidth: 150,
};
