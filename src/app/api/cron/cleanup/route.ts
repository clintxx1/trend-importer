import { type NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Daily TTL garbage collection (Vercel Cron → see vercel.json). Deletes the
 * storage objects then the rows for every trend whose expires_at has passed.
 * Vercel automatically sends `Authorization: Bearer ${CRON_SECRET}`.
 *
 * Note: the embed endpoint independently returns 410 for expired trends, so
 * exact expiry is enforced at read time regardless of when this GC runs.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: expired, error } = await admin
    .from("trends")
    .select("id, file_path, parsed_path")
    .lt("expires_at", new Date().toISOString());

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!expired || expired.length === 0) {
    return NextResponse.json({ deleted: 0 });
  }

  // Remove storage objects first so a failure leaves rows for the next run
  // (rather than orphaning objects with no row pointing at them).
  await admin.storage.from("trends-raw").remove(expired.map((t) => t.file_path));
  await admin.storage
    .from("trends-parsed")
    .remove(expired.map((t) => t.parsed_path));

  const ids = expired.map((t) => t.id);
  const { error: delErr } = await admin.from("trends").delete().in("id", ids);
  if (delErr) {
    return NextResponse.json({ error: delErr.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: ids.length });
}
