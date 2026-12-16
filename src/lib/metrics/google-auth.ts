// Search Console was added for the client search reports. Logins made before
// that only cover Analytics, which is fine for the morning sync.
const SCOPES = [
  "https://www.googleapis.com/auth/analytics.readonly",
  "https://www.googleapis.com/auth/webmasters.readonly",
];

function siteOrigin() {
  return (
    process.env.GOOGLE_OAUTH_ORIGIN ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://mm-digital-git-main-mm-digital.vercel.app"
  ).replace(/\/$/, "");
}

export function googleRedirectUri() {
  return `${siteOrigin()}/api/google/callback/`;
}

export function googleAuthUrl(state: string) {
  const id = process.env.GOOGLE_CLIENT_ID;
  if (!id) throw new Error("GOOGLE_CLIENT_ID is not set");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", id);
  url.searchParams.set("redirect_uri", googleRedirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", SCOPES.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeCode(code: string) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID || "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
      redirect_uri: googleRedirectUri(),
      grant_type: "authorization_code",
    }),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error_description || json.error || "Google token exchange failed");
  }
  return json as { access_token: string; refresh_token?: string; expires_in: number };
}

// Tokens last an hour; keep each one for 50 minutes so a dashboard load
// doesn't ask Google for a fresh one every time.
const tokenCache = new Map<string, { token: string; expires: number }>();

export async function googleAccessToken(refreshToken = process.env.GOOGLE_REFRESH_TOKEN) {
  const refresh = refreshToken;
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!refresh || !id || !secret) {
    throw new Error("Google OAuth env vars are missing");
  }
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refresh,
      client_id: id,
      client_secret: secret,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error_description || json.error || "Google refresh failed");
  }
  return String(json.access_token);
}

// The login used for the search reports on client dashboards (Analytics and
// Search Console). It's kept apart from GOOGLE_REFRESH_TOKEN so reconnecting
// it can never break the morning sync for every other client.
export async function googleReportsAccessToken() {
  const refresh = process.env.GOOGLE_SEARCH_REFRESH_TOKEN;
  if (!refresh) throw new Error("GOOGLE_SEARCH_REFRESH_TOKEN is not set");
  const cached = tokenCache.get(refresh);
  if (cached && cached.expires > Date.now()) return cached.token;
  const token = await googleAccessToken(refresh);
  tokenCache.set(refresh, { token, expires: Date.now() + 50 * 60_000 });
  return token;
}
