import { googleReportsAccessToken } from "@/lib/metrics/google-auth";

// Live website and Google search figures for a client dashboard, read straight
// from Google Analytics and Search Console for the range picked on the page.

export const REPORT_RANGES = [7, 28, 90] as const;
export type ReportRange = (typeof REPORT_RANGES)[number];
export const DEFAULT_RANGE: ReportRange = 28;

export function parseRange(value: unknown): ReportRange {
  const days = Number(Array.isArray(value) ? value[0] : value);
  return (REPORT_RANGES as readonly number[]).includes(days) ? (days as ReportRange) : DEFAULT_RANGE;
}

export type Ga4Report = {
  users: number;
  sessions: number;
  pageviews: number;
  topPages: { path: string; views: number; users: number }[];
};

export type SearchReport = {
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  topQueries: { query: string; clicks: number; impressions: number; position: number }[];
};

export type Section<T> = { data: T } | { error: string } | null;

export type ClientSearchReport = {
  range: ReportRange;
  from: string;
  to: string;
  ga4: Section<Ga4Report>;
  search: Section<SearchReport>;
};

function isoDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

// The last `days` days up to and including today (UK dates are close enough to UTC here).
export function rangeDates(days: number, now = new Date()) {
  const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const from = new Date(to);
  from.setUTCDate(to.getUTCDate() - (days - 1));
  return { from: isoDay(from), to: isoDay(to) };
}

async function google(url: string, body: unknown) {
  const token = await googleReportsAccessToken();
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error?.message || `Google returned ${res.status}`);
  return json;
}

type Ga4Row = { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] };

async function fetchGa4(propertyId: string, from: string, to: string): Promise<Ga4Report> {
  const id = propertyId.replace(/^properties\//, "");
  const json = await google(`https://analyticsdata.googleapis.com/v1beta/properties/${id}:batchRunReports`, {
    requests: [
      {
        dateRanges: [{ startDate: from, endDate: to }],
        metrics: [{ name: "totalUsers" }, { name: "sessions" }, { name: "screenPageViews" }],
      },
      {
        dateRanges: [{ startDate: from, endDate: to }],
        dimensions: [{ name: "pagePath" }],
        metrics: [{ name: "screenPageViews" }, { name: "totalUsers" }],
        orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
        limit: 10,
      },
    ],
  });
  const [totals, pages] = (json.reports || []) as { rows?: Ga4Row[] }[];
  const total = totals?.rows?.[0]?.metricValues || [];
  return {
    users: Number(total[0]?.value || 0),
    sessions: Number(total[1]?.value || 0),
    pageviews: Number(total[2]?.value || 0),
    topPages: (pages?.rows || []).map((row) => ({
      path: row.dimensionValues?.[0]?.value || "",
      views: Number(row.metricValues?.[0]?.value || 0),
      users: Number(row.metricValues?.[1]?.value || 0),
    })),
  };
}

type GscRow = { keys?: string[]; clicks?: number; impressions?: number; ctr?: number; position?: number };

async function fetchSearchConsole(site: string, from: string, to: string): Promise<SearchReport> {
  const url = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`;
  const [totals, queries] = await Promise.all([
    google(url, { startDate: from, endDate: to, dataState: "all" }),
    google(url, { startDate: from, endDate: to, dimensions: ["query"], rowLimit: 10, dataState: "all" }),
  ]);
  const total: GscRow = totals.rows?.[0] || {};
  return {
    clicks: total.clicks || 0,
    impressions: total.impressions || 0,
    ctr: total.ctr || 0,
    position: total.position || 0,
    topQueries: ((queries.rows || []) as GscRow[])
      .map((row) => ({
        query: row.keys?.[0] || "",
        clicks: row.clicks || 0,
        impressions: row.impressions || 0,
        position: row.position || 0,
      }))
      .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions),
  };
}

function friendlyError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (/GOOGLE_SEARCH_REFRESH_TOKEN|env vars are missing/i.test(message)) return "not-connected";
  if (/permission|insufficient|not have sufficient|forbidden|scope/i.test(message)) return "no-access";
  return message;
}

async function section<T>(run: (() => Promise<T>) | null): Promise<Section<T>> {
  if (!run) return null;
  try {
    return { data: await run() };
  } catch (error) {
    const reason = friendlyError(error);
    if (reason !== "not-connected") console.error("[search-report]", error);
    return { error: reason };
  }
}

// Short-lived cache so flicking between ranges or reloading doesn't hit Google
// every time. Figures only change a few times a day.
const cache = new Map<string, { at: number; report: ClientSearchReport }>();
const CACHE_MS = 15 * 60_000;

export async function getClientSearchReport(
  config: { ga4PropertyId?: string; searchConsoleSite?: string },
  range: ReportRange,
): Promise<ClientSearchReport> {
  const { from, to } = rangeDates(range);
  const key = `${config.ga4PropertyId}|${config.searchConsoleSite}|${from}|${to}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.report;

  const [ga4, search] = await Promise.all([
    section(config.ga4PropertyId ? () => fetchGa4(config.ga4PropertyId!, from, to) : null),
    section(config.searchConsoleSite ? () => fetchSearchConsole(config.searchConsoleSite!, from, to) : null),
  ]);
  const report: ClientSearchReport = { range, from, to, ga4, search };
  // Only keep answers that worked, so a fixed connection shows straight away.
  if (!(ga4 && "error" in ga4) && !(search && "error" in search)) cache.set(key, { at: Date.now(), report });
  return report;
}
