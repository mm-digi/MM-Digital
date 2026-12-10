import { readSessionToken, type Session } from "@/lib/auth";
import { CLIENT_DASHBOARDS, DEMO_DASHBOARDS, getDashboard, isDemoSlug } from "@/lib/clients";
import { readWpPage, splitDashboardHtml } from "@/lib/wp";

// Shared by the /api/mobile/* routes. The app sends its session token as
// `Authorization: Bearer <token>`.

export async function bearerSession(request: Request): Promise<Session | null> {
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  return token ? readSessionToken(token) : null;
}

// Which dashboard a request may see. Clients only ever get their own; MM
// Digital staff can pick any client with ?slug=; the App Store reviewer's
// staff login can only pick the demo clients.
export function allowedSlug(session: Session, requested: string | null) {
  if (session.role === "reviewer") return isDemoSlug(requested) ? requested : null;
  if (session.role !== "staff") return session.slug;
  return requested && getDashboard(requested) ? requested : null;
}

// The client logo from the dashboard page's hero, if it has one.
export function dashboardLogo(slug: string) {
  const html = readWpPage(slug);
  if (!html) return null;
  const { hero } = splitDashboardHtml(html);
  const match = hero.match(/<img[^>]*class="[^"]*mm-dash-client-logo[^"]*"[^>]*>/);
  const src = match?.[0].match(/src="([^"]+)"/)?.[1];
  return src || null;
}

export function dashboardSummary(slug: string) {
  const dashboard = getDashboard(slug);
  if (!dashboard) return null;
  return {
    slug: dashboard.slug,
    name: dashboard.name,
    heading: dashboard.heading,
    logo: dashboardLogo(slug),
    liveVisitors: Boolean(dashboard.liveVisitors),
  };
}

/** The App Store reviewer's staff login sees the demo clients instead of the real ones. */
export function allDashboards(session: Session) {
  const list = session.role === "reviewer" ? DEMO_DASHBOARDS : CLIENT_DASHBOARDS;
  return list.map((dashboard) => dashboardSummary(dashboard.slug)!)
    .sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
}
