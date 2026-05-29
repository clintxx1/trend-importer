import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Magic-link landing. Supports both supported email flows:
 *   - token_hash form (custom template):  ?token_hash=...&type=email
 *   - PKCE code form (default template):  ?code=...
 * Verifying sets the session cookie; then we redirect onward.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = sanitizeNext(searchParams.get("next"));

  const supabase = await createClient();
  let errorMessage = "invalid_or_expired_link";

  if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    errorMessage = error.message;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    errorMessage = error.message;
  }

  return NextResponse.redirect(
    `${origin}/login?error=${encodeURIComponent(errorMessage)}`,
  );
}

/** Only allow same-site relative paths to prevent open-redirects. */
function sanitizeNext(next: string | null): string {
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return "/dashboard";
}
