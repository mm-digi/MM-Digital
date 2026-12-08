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
  const clients = session.role === "staff" ? allDashboards() : [dashboardSummary(session.slug)].filter(Boolean);
  return corsJson({ staff: session.role === "staff", clients });
}
