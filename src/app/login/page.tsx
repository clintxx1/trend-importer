"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import TrendGlyph from "@/components/TrendGlyph";

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const params = useSearchParams();
  const next = sanitizeNext(params.get("next"));
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error"));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();

    const { data, error } =
      mode === "signin"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });

    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    if (!data.session) {
      // Happens if email confirmation is still enabled in Supabase.
      setError(
        "Account created, but email confirmation is on. Disable it in Supabase → Auth → Email, or confirm via the email link.",
      );
      setBusy(false);
      return;
    }
    // Full navigation so the server picks up the new session cookies.
    window.location.assign(next);
  }

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: 24,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 380,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 18,
        }}
      >
        <Link
          href="/"
          style={{ display: "flex", alignItems: "center", gap: 10 }}
          aria-label="Trend Importer home"
        >
          <span
            style={{
              width: 40,
              height: 40,
              borderRadius: 11,
              background: "#fff",
              border: "1px solid var(--panel-border)",
              display: "grid",
              placeItems: "center",
              boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
            }}
          >
            <TrendGlyph size={24} />
          </span>
          <span style={{ fontSize: 19, fontWeight: 800, color: "var(--text)" }}>
            Trend Importer
          </span>
        </Link>

        <div
          style={{
            width: "100%",
            border: "1px solid var(--panel-border)",
            borderRadius: 14,
            padding: 28,
            display: "flex",
            flexDirection: "column",
            gap: 16,
            background:
              "linear-gradient(120deg, rgba(0,166,214,0.08), transparent 70%)",
          }}
        >
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>
            {mode === "signin" ? "Sign in" : "Create your account"}
          </h1>

          <form
            onSubmit={submit}
            style={{ display: "flex", flexDirection: "column", gap: 12 }}
          >
            <input
              type="email"
              required
              autoFocus
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              style={inputStyle}
            />
            <input
              type="password"
              required
              minLength={6}
              autoComplete={
                mode === "signin" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                mode === "signin" ? "Password" : "Password (min 6 characters)"
              }
              style={inputStyle}
            />
            <button
              type="submit"
              disabled={busy}
              style={{
                background: "var(--accent)",
                color: "#fff",
                fontWeight: 700,
                fontSize: 14,
                padding: "10px 14px",
                borderRadius: 8,
                border: "none",
                cursor: busy ? "default" : "pointer",
                opacity: busy ? 0.7 : 1,
              }}
            >
              {busy
                ? "Please wait…"
                : mode === "signin"
                  ? "Sign in"
                  : "Create account"}
            </button>
            {error && (
              <p style={{ color: "var(--danger)", fontSize: 13, margin: 0 }}>
                {error}
              </p>
            )}
          </form>

          <button
            type="button"
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError(null);
            }}
            style={{
              border: "none",
              background: "none",
              padding: 0,
              fontSize: 13,
              color: "var(--accent)",
              fontWeight: 600,
              cursor: "pointer",
              textAlign: "left",
            }}
          >
            {mode === "signin"
              ? "Need an account? Create one"
              : "Already have an account? Sign in"}
          </button>

          <Link href="/" style={{ fontSize: 13, color: "var(--text-muted)" }}>
            ← Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}

const inputStyle: React.CSSProperties = {
  border: "1px solid var(--panel-border)",
  borderRadius: 8,
  padding: "10px 12px",
  fontSize: 14,
};

/** Only allow same-site relative paths to prevent open-redirects. */
function sanitizeNext(next: string | null): string {
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return "/dashboard";
}
