import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the Supabase session cookie on every (non-static) request and gates
 * the authenticated routes. Public routes — including the landing page, auth
 * pages, the embed view, and the embed/cron APIs — are never redirected so the
 * third-party WebIQ iframe and the cron job keep working without a session.
 */

// Only these prefixes require a logged-in user. Everything else is public.
const PROTECTED_PREFIXES = ["/upload", "/dashboard", "/trends"];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Do NOT run code between createServerClient and getClaims (avoids random
  // sign-outs). getClaims verifies the JWT locally when signing keys are on.
  const { data } = await supabase.auth.getClaims();
  const isAuthed = Boolean(data?.claims);

  const path = request.nextUrl.pathname;
  const needsAuth = PROTECTED_PREFIXES.some(
    (p) => path === p || path.startsWith(p + "/"),
  );

  if (needsAuth && !isAuthed) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  return response;
}
