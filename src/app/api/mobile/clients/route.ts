import { corsJson, corsPreflight } from "@/lib/mobile-cors";
import { allDashboards, bearerSession, dashboardSummary } from "@/lib/mobile-auth";

export async function OPTIONS() {
  return corsPreflight();
}

// The dashboards this login can open: every client for MM Digital staff, just
// their own for a client.
export async function GET(request: Request) {
  const session = await bearerSession(request);
  if (!session) {
    return corsJson({ error: "Not signed in." }, { status: 401 });
  }
  // The reviewer's staff login gets the staff screen, but only with the demo clients.
  const staff = session.role === "staff" || session.role === "reviewer";
  const clients = staff ? allDashboards(session) : [dashboardSummary(session.slug)].filter(Boolean);
  return corsJson({ staff, clients });
}
