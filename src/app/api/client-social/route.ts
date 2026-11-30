// Social media figures for a client's own staff pages (Pebble Brook's booking
// system shows them on its Visitors page). Server to server only: the caller
// sends the same shared key as the live visitors feed. Totals only, from the
// figures the dashboard already holds.

import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { getDashboard } from "@/lib/clients";
import { createAdminClient } from "@/lib/supabase/admin";
import { findClient, getClientSnapshot, type MetricTotals } from "@/lib/metrics/snapshot";

const SOCIAL = ["facebook", "instagram", "linkedin"] as const;
const NO_STORE = { "Cache-Control": "no-store" };

function keyMatches(given: string, expected: string | undefined): boolean {
  if (!expected || expected.length < 24 || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

function pick(t: MetricTotals | undefined) {
  return { impressions: t?.impressions ?? 0, reach: t?.reach ?? 0, engagement: t?.engagement ?? 0 };
}

export async function GET(request: Request) {
  await connection();
  const slug = new URL(request.url).searchParams.get("slug") ?? "";
  const dashboard = getDashboard(slug);
  const auth = request.headers.get("authorization") ?? "";
  const given = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!dashboard?.liveVisitors || !keyMatches(given, process.env[dashboard.liveVisitors.keyEnv])) {
    return Response.json({ error: "Not allowed" }, { status: 401, headers: NO_STORE });
  }

  try {
    const [snapshot, client] = await Promise.all([getClientSnapshot(dashboard.slug), findClient(dashboard.slug)]);
    const channels = [];
    for (const source of SOCIAL) {
      if (!client) break;
      // The last day each channel has figures for, so a stalled feed shows as such.
      const { data: latest } = await createAdminClient()
        .from("daily_metrics")
        .select("date, followers")
        .eq("client_id", client.id)
        .eq("source", source)
        .order("date", { ascending: false })
        .limit(60);
      if (!latest?.length) continue;
      const followers = latest.find((row) => Number(row.followers) > 0);
      channels.push({
        source,
        upTo: String(latest[0].date),
        followers: followers ? Number(followers.followers) : null,
        week: pick(snapshot?.bySourceWeek[source]),
        month: pick(snapshot?.bySourceMonth[source]),
        previousMonth: pick(snapshot?.bySourcePrevMonth[source]),
      });
    }
    return Response.json({ updatedAt: snapshot?.updatedAt ?? null, channels }, { headers: NO_STORE });
  } catch (e) {
    console.error("Client social feed failed:", e);
    return Response.json({ error: "Not available" }, { status: 503, headers: NO_STORE });
  }
}
