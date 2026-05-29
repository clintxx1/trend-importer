import { type NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Public embed data endpoint. Validates a trend's share token + expiry, then
 * streams the parsed Dataset JSON. Uses the service-role client (bypasses RLS),
 * so the token + expiry checks here are the only access gate.
 *
 * The JSON is streamed through this stable endpoint (not a Storage signed URL)
 * so a long-lived WebIQ iframe never hits an expired URL. Trends are immutable
 * until they're deleted, so we serve a strong ETag for cheap 304 re-fetches.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  if (!token) return NextResponse.json({ error: "missing token" }, { status: 400 });

  const admin = createAdminClient();
  const { data: trend, error } = await admin
    .from("trends")
    .select("id, parsed_path, expires_at")
    .eq("share_token", token)
    .maybeSingle();

  if (error) {
    // A real DB/config error — surface it instead of masking as "not found".
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!trend) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  if (new Date(trend.expires_at).getTime() < Date.now()) {
    return NextResponse.json({ error: "expired" }, { status: 410 });
  }

  const etag = `"${trend.id}"`;
  if (request.headers.get("if-none-match") === etag) {
    return new NextResponse(null, { status: 304, headers: cacheHeaders(etag) });
  }

  const { data: blob, error: dlErr } = await admin.storage
    .from("trends-parsed")
    .download(trend.parsed_path);
  if (dlErr || !blob) {
    return NextResponse.json({ error: "data unavailable" }, { status: 404 });
  }

  const text = await blob.text();
  return new NextResponse(text, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...cacheHeaders(etag),
    },
  });
}

function cacheHeaders(etag: string): Record<string, string> {
  return {
    ETag: etag,
    // Immutable content; short max-age + revalidation keeps egress low while
    // honoring deletion/expiry reasonably quickly.
    "Cache-Control": "public, max-age=60, must-revalidate",
    "Referrer-Policy": "no-referrer",
  };
}
