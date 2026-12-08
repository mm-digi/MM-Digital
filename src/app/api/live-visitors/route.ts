// Live visitors for a client dashboard that has a feed (Pebble Brook): only
// for that client's login or MM Digital staff. The client's key stays here on
// the server; the browser only ever gets the totals.

import { getSession } from "@/lib/auth";
import { getDashboard } from "@/lib/clients";
import { fetchLiveVisitors } from "@/lib/live-visitors";

export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("slug") ?? "";
  const session = await getSession();
  const allowed = session && (session.role === "staff" || session.slug === slug);
  const result = allowed ? await fetchLiveVisitors(getDashboard(slug)) : { ok: false as const, status: 404, error: "Not available" };
  const headers = { "Cache-Control": "no-store" };
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status, headers });
  return Response.json(result.data, { headers });
}
