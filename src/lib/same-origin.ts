// The API routes have no sign-in, so they accept browser requests only from this app's own pages.
// That stops other websites from using the chat through a visitor's browser. It does not stop a
// script: curl can send any Origin header it likes. Before putting this on the public internet, add
// sign-in or rate limiting in front of /api/chat, or anyone can spend the Claude credits.
//
// Allowed: the origin the request was addressed to, the host a proxy forwarded it for, and any
// origins in ALLOWED_ORIGINS (comma-separated, e.g. a preview domain).
export function hasAllowedOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") return false;
  let normalized: string;
  try {
    normalized = new URL(origin).origin;
  } catch {
    return false;
  }
  if (normalized !== origin) return false;

  const allowed = new Set([new URL(request.url).origin]);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (host) {
    const proto = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
    allowed.add(`${proto}://${host}`);
  }
  for (const entry of (process.env.ALLOWED_ORIGINS ?? "").split(",")) {
    try {
      if (entry.trim()) allowed.add(new URL(entry.trim()).origin);
    } catch {
      // A malformed entry is ignored rather than broadening access.
    }
  }
  return allowed.has(normalized);
}

/**
 * For the GET routes the app's own components fetch (photos, street routes). Browsers send no
 * Origin header on a same-origin GET, so this also accepts the Sec-Fetch-Site header every
 * current browser adds. Like the Origin check, it stops other websites, not scripts.
 */
export function isOwnPageRequest(request: Request) {
  return request.headers.get("sec-fetch-site") === "same-origin" || hasAllowedOrigin(request);
}

/** The answer for a request from somewhere other than the app's own pages. */
export const notAllowed = () => Response.json({ error: { message: "Not allowed." } }, { status: 403 });
