/**
 * Session-only emulation over IndexedDB. IndexedDB persists across sessions, so
 * we approximate "data disappears when the app/browser closes" with three
 * layers:
 *   1. A sessionStorage token (per tab-session). On load, if the DB's stored
 *      token differs, the DB is from a previous session → wipe it. This is the
 *      real session boundary.
 *   2. purgeExcept() when a new dataset is saved, so only the current one lives.
 *   3. Best-effort clear on pagehide (async deletes may not finish on unload,
 *      so this is a bonus, not the guarantee).
 */

import { clearAll, getMeta, setMeta } from "./db";

const TOKEN_KEY = "trend-importer:session";
const META_TOKEN = "sessionToken";

function currentToken(): string {
  if (typeof window === "undefined") return "";
  let token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) {
    token =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : String(Date.now()) + Math.random();
    sessionStorage.setItem(TOKEN_KEY, token);
  }
  return token;
}

/**
 * Ensure the IndexedDB store belongs to the current browser session. If the
 * stored token doesn't match (DB left over from a previous session), wipe it.
 * Call once early on each page.
 */
export async function ensureSession(): Promise<void> {
  if (typeof window === "undefined") return;
  const token = currentToken();
  const stored = await getMeta(META_TOKEN);
  if (stored !== token) {
    await clearAll();
    await setMeta(META_TOKEN, token);
  }
}

/** Register a best-effort wipe when the page is being unloaded/hidden for good. */
export function registerPagehideClear(): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => {
    // Fire-and-forget; may not complete during unload, hence the token guard.
    void clearAll();
  };
  window.addEventListener("pagehide", handler);
  return () => window.removeEventListener("pagehide", handler);
}
