import { DEMO_DASHBOARDS, isDemoSlug } from "@/lib/clients";

// Made-up daily figures for the demo dashboards (the App Store reviewer
// logins). They're shaped like rows from the daily_metrics table, so the
// dashboard, summary, history and Ask MM answers are all worked out by the
// same code as a real client's. The numbers are the same every time a given
// day is shown, and always end today.

export type DemoRow = {
  date: string;
  source: string;
  sessions: number | null;
  spend: number | null;
  clicks: number | null;
  impressions: number | null;
  reach: number | null;
  engagement: number | null;
  conversions: number | null;
  followers: number | null;
  extra: Record<string, unknown>;
  updated_at: string;
};

type Profile = {
  /** Website visits on an average day. */
  sessions: number;
  facebook?: number;
  instagram?: number;
  linkedin?: number;
  /** Facebook Ads spend per day, in pounds. */
  ads?: number;
  campaigns?: string[];
};

const PROFILES: Record<string, Profile> = {
  "demo-harbour-lane-bakery": {
    sessions: 140,
    facebook: 1900,
    instagram: 3200,
    ads: 12,
    campaigns: ["Christmas cake orders", "Weekend brunch", "Local awareness"],
  },
  "demo-northfield-physio": { sessions: 95, facebook: 1100, instagram: 1500 },
  "demo-copperleaf-interiors": { sessions: 70, instagram: 2600, linkedin: 600 },
};

/** How many months of history the demo dashboards have. */
const HISTORY_MONTHS = 7;

export function demoClient(slug: string) {
  if (!isDemoSlug(slug)) return null;
  const dashboard = DEMO_DASHBOARDS.find((d) => d.slug === slug)!;
  return { id: `demo:${slug}`, name: dashboard.name, slug };
}

/** The first day the demo dashboards have figures for: the 1st, a few months ago. */
export function demoStartDate(today = new Date()) {
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (HISTORY_MONTHS - 1), 1));
  return start.toISOString().slice(0, 10);
}

// A small seeded random number generator, so a day's figures never change.
function seeded(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const DAY_MS = 86_400_000;

export function demoMetricRows(slug: string, fromIso: string, toIso: string): DemoRow[] {
  const profile = PROFILES[slug];
  if (!profile) return [];
  const start = Date.parse(`${demoStartDate()}T00:00:00Z`);
  const from = Math.max(Date.parse(`${fromIso}T00:00:00Z`), start);
  const to = Date.parse(`${toIso}T00:00:00Z`);
  const updatedAt = new Date().toISOString();
  const rows: DemoRow[] = [];

  for (let t = from; t <= to; t += DAY_MS) {
    const date = new Date(t).toISOString().slice(0, 10);
    const random = seeded(`${slug}:${date}`);
    const jitter = (spread = 0.25) => 1 + (random() - 0.5) * 2 * spread;
    // Steady growth over the months, a little busier at weekends.
    const growth = 1 + ((t - start) / DAY_MS) * 0.0025;
    const weekday = new Date(t).getUTCDay();
    const weekend = weekday === 0 || weekday === 6 ? 1.2 : 1;
    const days = Math.floor((t - start) / DAY_MS);
    const base = { date, sessions: null, spend: null, clicks: null, impressions: null, reach: null, engagement: null, conversions: null, followers: null, updated_at: updatedAt };

    const sessions = Math.round(profile.sessions * growth * weekend * jitter());
    rows.push({
      ...base,
      source: "ga4",
      sessions,
      conversions: Math.round(sessions * 0.03 * jitter(0.5)),
      extra: {
        pageviews: Math.round(sessions * 2.4 * jitter(0.15)),
        new_users: Math.round(sessions * 0.68 * jitter(0.1)),
        avg_duration: Math.round(95 * jitter(0.3)),
      },
    });

    const social = (source: string, size: number, startFollowers: number, perDay: number) => {
      const impressions = Math.round(size * growth * weekend * jitter(0.35));
      const engagement = Math.round(impressions * 0.045 * jitter(0.4));
      rows.push({
        ...base,
        source,
        impressions,
        reach: Math.round(impressions * 0.72 * jitter(0.1)),
        engagement,
        followers: Math.round(startFollowers + days * perDay),
        extra: {},
      });
    };
    if (profile.facebook) social("facebook", profile.facebook, 2400, 1.4);
    if (profile.instagram) social("instagram", profile.instagram, 3800, 3.1);
    if (profile.linkedin) social("linkedin", profile.linkedin, 450, 0.6);

    if (profile.ads && profile.campaigns?.length) {
      const campaigns = profile.campaigns.map((name, i) => {
        const spend = Math.round(((profile.ads! / profile.campaigns!.length) * (1.3 - i * 0.25) * jitter(0.3)) * 100) / 100;
        const clicks = Math.round(spend * 3.2 * jitter(0.3));
        return { name, spend, clicks, conversions: Math.round(clicks * 0.08 * jitter(0.6)) };
      });
      const sum = (key: "spend" | "clicks" | "conversions") => campaigns.reduce((total, c) => total + c[key], 0);
      const spend = Math.round(sum("spend") * 100) / 100;
      rows.push({
        ...base,
        source: "facebook_ads",
        spend,
        clicks: sum("clicks"),
        impressions: Math.round(spend * 160 * jitter(0.2)),
        reach: Math.round(spend * 110 * jitter(0.2)),
        conversions: sum("conversions"),
        extra: { campaigns },
      });
    }
  }
  return rows;
}
