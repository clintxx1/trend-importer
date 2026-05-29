"use server";

import { createClient } from "@/lib/supabase/server";

export interface CreateTrendInput {
  id: string;
  name: string;
  sourceType: "csv" | "json" | "sqlite";
  filePath: string;
  parsedPath: string;
  byteSize: number;
  seriesCount: number;
  summary: Record<string, unknown>;
}

export type CreateTrendResult =
  | { ok: true; token: string }
  | { ok: false; error: string };

/**
 * Inserts a trends row owned by the current user and returns its share token.
 * The owner is taken from the server session (not the client) so it can't be
 * spoofed; RLS also enforces auth.uid() = owner.
 */
export async function createTrend(
  input: CreateTrendInput,
): Promise<CreateTrendResult> {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const owner = claimsData?.claims?.sub;
  if (!owner) return { ok: false, error: "You must be signed in to save a trend." };

  const { data, error } = await supabase
    .from("trends")
    .insert({
      id: input.id,
      owner,
      name: input.name,
      source_type: input.sourceType,
      file_path: input.filePath,
      parsed_path: input.parsedPath,
      byte_size: input.byteSize,
      series_count: input.seriesCount,
      summary: input.summary,
    })
    .select("share_token")
    .single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, token: data.share_token as string };
}
