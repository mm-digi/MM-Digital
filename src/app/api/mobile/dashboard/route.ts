import { getClientHistory } from "@/lib/metrics/history";
import { buildInsights } from "@/lib/metrics/insights";
import { getClientSnapshot } from "@/lib/metrics/snapshot";
import { buildSummary } from "@/lib/metrics/summary";
import { corsJson, corsPreflight } from "@/lib/mobile-cors";
import { allowedSlug, bearerSession, dashboardSummary } from "@/lib/mobile-auth";

export async function OPTIONS() {
  return corsPreflight();
}

// Everything the app's dashboard screen shows, in one request. Staff pass
// ?slug= to choose a client; clients always get their own dashboard.
export async function GET(request: Request) {
  const session = await bearerSession(request);
  if (!session) {
    return corsJson({ error: "Not signed in." }, { status: 401 });
  }

  const slug = allowedSlug(session, new URL(request.url).searchParams.get("slug"));
  if (!slug) {
    return corsJson({ error: "Choose a client to see their dashboard." }, { status: 400 });
  }

  const [snapshot, history] = await Promise.all([
    getClientSnapshot(slug).catch(() => null),
    getClientHistory(slug).catch(() => null),
  ]);
  const dashboard = dashboardSummary(slug);
  if (!snapshot) {
    return corsJson({ error: "No data yet for this dashboard.", dashboard }, { status: 404 });
  }

  const summary = buildSummary(
    snapshot.clientName,
    snapshot.week,
    snapshot.month,
    snapshot.bySourceWeek,
    snapshot.seriesBySource.amazon,
    snapshot.seriesBySource.woocommerce
  );

  return corsJson({
    session,
    dashboard,
    snapshot,
    summary,
    history,
    insights: buildInsights(snapshot),
  });
}
