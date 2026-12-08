import { readSessionToken, type Session } from "@/lib/auth";
import { CLIENT_DASHBOARDS, getDashboard } from "@/lib/clients";
import { readWpPage, splitDashboardHtml } from "@/lib/wp";

// Shared by the /api/mobile/* routes. The app sends its session token as
// `Authorization: Bearer <token>`.

export async function bearerSession(request: Request): Promise<Session | null> {
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  return token ? readSessionToken(token) : null;
}

// Which dashboard a request may see. Clients only ever get their own; MM
// Digital staff can pick any client with ?slug=.
export function allowedSlug(session: Session, requested: string | null) {
  if (session.role !== "staff") return session.slug;
  return requested && getDashboard(requested) ? requested : null;
}

// Dashboards whose page has no logo in its hero; the app uses these instead.
const LOGO_FALLBACKS: Record<string, string> = {
  "intentional-dating-dashboard": "/logos/grid/forth.webp",
  "my-prop-pilot-dashboard": "/logos/grid/my-prop-pilot.webp",
  "tors-vodka-dashboard": "/logos/grid/tors-distillery.webp",
};

// The client logo from the dashboard page's hero, if it has one.
export function dashboardLogo(slug: string) {
  return heroLogo(slug) || LOGO_FALLBACKS[slug] || null;
}

function heroLogo(slug: string) {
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

export function allDashboards() {
  return CLIENT_DASHBOARDS.map((dashboard) => dashboardSummary(dashboard.slug)!)
    .sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
}
