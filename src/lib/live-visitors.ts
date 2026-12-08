import type { ClientDashboard } from "@/lib/clients";

// Fetches a client's live visitor totals from their own counter (Pebble Brook's
// booking app). The key stays on the server. Used by the website and the app.

export type LiveVisitorsResult =
  | { ok: true; data: unknown }
  | { ok: false; status: number; error: string };

export async function fetchLiveVisitors(dashboard: ClientDashboard | undefined): Promise<LiveVisitorsResult> {
  if (!dashboard?.liveVisitors) return { ok: false, status: 404, error: "Not available" };
  const key = process.env[dashboard.liveVisitors.keyEnv];
  if (!key) return { ok: false, status: 503, error: "Not set up yet" };
  try {
    const res = await fetch(dashboard.liveVisitors.url, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return { ok: true, data: await res.json() };
  } catch (e) {
    console.error("Live visitors unavailable:", e);
    return { ok: false, status: 502, error: "Not available right now" };
  }
}
