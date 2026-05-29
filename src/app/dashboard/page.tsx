import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import DashboardList, { type TrendRow } from "./DashboardList";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("trends")
    .select("id, name, series_count, created_at, expires_at, share_token")
    .order("created_at", { ascending: false });

  const trends = (data ?? []) as TrendRow[];

  return (
    <main
      style={{
        maxWidth: 1000,
        margin: "0 auto",
        padding: "24px 20px 56px",
        display: "flex",
        flexDirection: "column",
        gap: 20,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Your trends</h1>
        <Link
          href="/upload"
          style={{
            background: "var(--accent)",
            color: "#fff",
            fontWeight: 700,
            fontSize: 14,
            padding: "9px 16px",
            borderRadius: 8,
          }}
        >
          + New trend
        </Link>
        <form action="/auth/signout" method="post" style={{ marginLeft: "auto" }}>
          <button
            type="submit"
            style={{
              border: "1px solid var(--panel-border)",
              background: "#fff",
              borderRadius: 8,
              padding: "8px 14px",
              fontSize: 13,
              cursor: "pointer",
              color: "var(--text)",
            }}
          >
            Sign out
          </button>
        </form>
      </div>

      {trends.length === 0 ? (
        <div
          style={{
            border: "1px dashed var(--panel-border)",
            borderRadius: 12,
            padding: "40px 24px",
            textAlign: "center",
            color: "var(--text-muted)",
            fontSize: 14,
          }}
        >
          No trends yet. <Link href="/upload" style={{ color: "var(--accent)", fontWeight: 600 }}>Upload your first file →</Link>
        </div>
      ) : (
        <DashboardList trends={trends} />
      )}
    </main>
  );
}
