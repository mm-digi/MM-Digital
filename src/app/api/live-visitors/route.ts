// Live visitors for a client dashboard that has a feed (Pebble Brook): only
// for that client's login or MM Digital staff. The client's key stays here on
// the server; the browser only ever gets the totals.

import { getSession } from "@/lib/auth";
import { getDashboard } from "@/lib/clients";

export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("slug") ?? "";
  const dashboard = getDashboard(slug);
  const session = await getSession();
  const allowed = session && (session.role === "staff" || session.slug === slug);
  if (!dashboard?.liveVisitors || !allowed) {
    return Response.json({ error: "Not available" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  const key = process.env[dashboard.liveVisitors.keyEnv];
  if (!key) {
    return Response.json({ error: "Not set up yet" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  try {
    const res = await fetch(dashboard.liveVisitors.url, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return Response.json(await res.json(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("Live visitors unavailable:", e);
    return Response.json({ error: "Not available right now" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
