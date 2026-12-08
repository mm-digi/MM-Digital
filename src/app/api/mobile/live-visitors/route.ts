import { getDashboard } from "@/lib/clients";
import { fetchLiveVisitors } from "@/lib/live-visitors";
import { corsJson, corsPreflight } from "@/lib/mobile-cors";
import { allowedSlug, bearerSession } from "@/lib/mobile-auth";

export async function OPTIONS() {
  return corsPreflight();
}

// Live visitors for the app (Pebble Brook): same rules as the website's
// /api/live-visitors, with the session from the bearer token.
export async function GET(request: Request) {
  const session = await bearerSession(request);
  if (!session) {
    return corsJson({ error: "Not signed in." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  const slug = allowedSlug(session, new URL(request.url).searchParams.get("slug"));
  const result = await fetchLiveVisitors(slug ? getDashboard(slug) : undefined);
  if (!result.ok) {
    return corsJson({ error: result.error }, { status: result.status, headers: { "Cache-Control": "no-store" } });
  }
  return corsJson(result.data, { headers: { "Cache-Control": "no-store" } });
}
