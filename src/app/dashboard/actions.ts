"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Delete a trend the current user owns: storage objects + row. */
export async function deleteTrend(id: string): Promise<void> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return;

  // RLS-scoped select: only returns the row if the caller owns it.
  const { data: row } = await supabase
    .from("trends")
    .select("file_path, parsed_path")
    .eq("id", id)
    .maybeSingle();
  if (!row) return;

  const admin = createAdminClient();
  await admin.storage.from("trends-raw").remove([row.file_path]);
  await admin.storage.from("trends-parsed").remove([row.parsed_path]);
  await admin.from("trends").delete().eq("id", id);

  revalidatePath("/dashboard");
}
