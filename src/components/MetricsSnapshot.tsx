import ChannelChart from "@/components/ChannelChart";
import DashboardAssistant from "@/components/DashboardAssistant";
import MonthlyHistory from "@/components/MonthlyHistory";
import { formatDateRange } from "@/lib/metrics/dates";
import { getClientHistory } from "@/lib/metrics/history";
import { buildInsights } from "@/lib/metrics/insights";
import { buildSummary, change, formatNumber } from "@/lib/metrics/summary";
import { getClientSnapshot, type CampaignPoint, type DayPoint, type MetricTotals, type PeriodBlock } from "@/lib/metrics/snapshot";

const TILES: { key: keyof MetricTotals; label: string; prefix: string }[] = [
  { key: "sessions", label: "Website sessions", prefix: "" },
  { key: "spend", label: "Ad spend", prefix: "£" },
  { key: "clicks", label: "Clicks", prefix: "" },
  { key: "impressions", label: "Impressions", prefix: "" },
  { key: "reach", label: "Reach", prefix: "" },
  { key: "engagement", label: "Engagement", prefix: "" },
];

const SOURCE_LABELS: Record<string, string> = {
  ga4: "Website",
  facebook: "Facebook",
  facebook_ads: "Facebook Ads",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  linkedin_ads: "LinkedIn Ads",
  amazon: "Amazon",
  woocommerce: "Online shop",
};

// Channels always appear in this order, whatever order the data arrives in.
function sourceOrder(source: string) {
  const index = Object.keys(SOURCE_LABELS).indexOf(source);
  return index === -1 ? Infinity : index;
}

function PeriodGrid({ period, compare }: { period: PeriodBlock; compare: string }) {
  return (
    <div>
      <div className="mb-4">
        <span className="eyebrow mb-1 block">{period.label}</span>
        <p className="text-sm text-[#cfcfcf]">
          {formatDateRange(period.from, period.to)} · vs previous {compare}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {TILES.map(({ key, label, prefix }) => (
          <div
            key={`${period.label}-${key}`}
            className="mm-card p-4 sm:p-5"
          >
            <div className="text-xs text-[#cfcfcf] sm:text-sm">{label}</div>
            <div className="mt-2 text-xl font-bold text-[#ff808b] sm:text-2xl">
              {prefix}
              {formatNumber(period.totals[key])}
            </div>
            <div className="mt-1 text-xs text-white/60">{change(period.totals[key], period.previous[key])}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

const SOURCE_COLUMNS: { key: keyof MetricTotals; label: string; prefix: string }[] = [
  { key: "sessions", label: "Sessions", prefix: "" },
  { key: "spend", label: "Spend", prefix: "£" },
  { key: "clicks", label: "Clicks", prefix: "" },
  { key: "impressions", label: "Impressions", prefix: "" },
  { key: "reach", label: "Reach", prefix: "" },
  { key: "engagement", label: "Engagement", prefix: "" },
];

function SourceTable({ title, data }: { title: string; data: Record<string, MetricTotals> }) {
  // One card per channel listing only the figures it actually has, so
  // channels that don't report a measure don't leave gaps or 0s behind.
  const channels = Object.entries(data)
    .sort(([a], [b]) => sourceOrder(a) - sourceOrder(b))
    .map(([source, totals]) => [source, SOURCE_COLUMNS.filter(({ key }) => totals[key] > 0), totals] as const)
    .filter(([, columns]) => columns.length);
  if (!channels.length) return null;
  return (
    <div className="mm-card p-5">
      <h3 className="mb-4 font-serif text-xl">{title}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {channels.map(([source, columns, totals]) => (
          <div key={source} className="rounded-xl border border-white/10 p-4">
            <div className="mb-2 font-bold text-white">{SOURCE_LABELS[source] || source}</div>
            <dl className="space-y-1.5 text-sm" style={{ margin: 0 }}>
              {columns.map(({ key, label, prefix }) => (
                <div key={key} className="flex items-baseline justify-between gap-3">
                  <dt className="text-[#cfcfcf]">{label}</dt>
                  <dd className="font-bold text-[#ff808b]" style={{ margin: 0 }}>
                    {prefix}
                    {formatNumber(totals[key])}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}

function chartGroup(
  title: string,
  charts: [string, string, Exclude<keyof DayPoint, "date">][],
  snapshot: NonNullable<Awaited<ReturnType<typeof getClientSnapshot>>>,
  source: string
) {
  const sourceSeries = snapshot.seriesBySource[source];
  if (!sourceSeries) return null;
  const visible = charts.filter(([, , metric]) => sourceSeries.some((point) => Number(point[metric] || 0) > 0));
  if (!visible.length) return null;
  const sourceTotals = { [source]: snapshot.bySourceMonth[source] || emptySourceTotals() };
  return (
    <div>
      <h3 className="mb-4 font-serif text-2xl">{title}</h3>
      <div className="grid gap-4 lg:grid-cols-2">
        {visible.map(([chartTitle, description, metric]) => (
          <ChannelChart
            key={chartTitle}
            title={chartTitle}
            description={description}
            metric={metric}
            prefix={metric === "spend" || metric === "sales" ? "£" : ""}
            duration={metric === "avgDuration"}
            series={sourceSeries}
            seriesBySource={{ [source]: sourceSeries }}
            bySource={sourceTotals}
          />
        ))}
      </div>
    </div>
  );
}

function emptySourceTotals(): MetricTotals {
  return {
    sessions: 0,
    spend: 0,
    clicks: 0,
    impressions: 0,
    reach: 0,
    engagement: 0,
    conversions: 0,
  };
}

function CampaignBars({ campaigns }: { campaigns: CampaignPoint[] }) {
  if (!campaigns.length) return null;
  const max = Math.max(...campaigns.map((campaign) => campaign.conversions || campaign.clicks), 1);
  return (
    <div className="mm-card p-5">
      <h3 className="font-serif text-xl">Ad leads by campaign</h3>
      <p className="mb-4 text-sm text-[#cfcfcf]">Results for each Facebook Ads campaign this month.</p>
      <div className="space-y-3">
        {campaigns.slice(0, 12).map((campaign) => (
          <div key={campaign.name}>
            <div className="mb-1 flex justify-between gap-3 text-sm">
              <span>{campaign.name}</span>
              <span className="text-[#ff808b]">
                {campaign.conversions || campaign.clicks} results · £{campaign.spend.toFixed(0)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/10">
              <div
                className="h-2 rounded-full bg-[#ff808b]"
                style={{ width: `${Math.max(6, ((campaign.conversions || campaign.clicks) / max) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default async function MetricsSnapshot({ slug }: { slug: string }) {
  let snapshot = null;
  const historyPromise = getClientHistory(slug).catch(() => null);
  try {
    snapshot = await getClientSnapshot(slug);
  } catch {
    return null;
  }
  if (!snapshot) return null;
  const history = await historyPromise;

  const updated = snapshot.updatedAt
    ? new Date(snapshot.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })
    : "waiting for first sync";

  return (
    <section className="px-6 pb-8 pt-10">
      <div className="mx-auto max-w-[1600px] space-y-10">
        <div>
          <span className="eyebrow mb-2 block">Live reporting</span>
          <h2 className="font-serif text-3xl">Performance snapshot</h2>
          <p className="mt-4 max-w-4xl text-[1.08rem] leading-8 text-[#cfcfcf]">
            {buildSummary(snapshot.clientName, snapshot.week, snapshot.month, snapshot.bySourceWeek, snapshot.seriesBySource.amazon, snapshot.seriesBySource.woocommerce)}
          </p>
          <p className="mt-3 text-sm text-white/50">Updated {updated}.</p>
        </div>

        <PeriodGrid period={snapshot.week} compare="week" />
        <PeriodGrid period={snapshot.month} compare="month" />

        {history ? <MonthlyHistory months={history} /> : null}

        {chartGroup("Website", [
          ["Website views", "How many pages were viewed.", "pageviews"],
          ["Website sessions", "How many visits the website received.", "sessions"],
          ["Average website duration", "How long people stayed on the site.", "avgDuration"],
          ["New website users", "First-time visitors from Google Analytics.", "newUsers"],
        ], snapshot, "ga4")}

        {chartGroup("Facebook", [
          ["Facebook page views", "Times people viewed the Facebook page.", "pageViews"],
          ["Facebook followers", "Total page followers.", "followers"],
          ["Facebook page impressions", "How often Facebook content was shown.", "impressions"],
          ["Facebook post reactions", "Reactions and engagement on posts.", "reactions"],
        ], snapshot, "facebook")}

        {chartGroup("Instagram", [
          ["Instagram views", "How many times Instagram content was viewed.", "views"],
          ["Instagram followers", "Follower count from Instagram.", "followers"],
          ["Instagram reach", "Unique accounts reached.", "reach"],
          ["Instagram likes", "Likes on Instagram posts.", "likes"],
        ], snapshot, "instagram")}

        {chartGroup("LinkedIn", [
          ["LinkedIn page views", "Views of the LinkedIn page.", "pageViews"],
          ["LinkedIn total likes", "Likes on LinkedIn posts.", "likes"],
          ["LinkedIn impressions", "How often LinkedIn content was shown.", "impressions"],
          ["LinkedIn page engagement", "Shares, comments and other engagement.", "engagement"],
        ], snapshot, "linkedin")}

        {chartGroup("Facebook Ads", [
          ["Ad spend over time", "Paid spend on Facebook Ads.", "spend"],
          ["Ad results over time", "Leads and conversions from ads.", "conversions"],
          ["Ad clicks over time", "Clicks on Facebook ads.", "clicks"],
          ["Ad impressions over time", "How often ads were shown.", "impressions"],
        ], snapshot, "facebook_ads")}

        {chartGroup("Online shop", [
          ["Online shop sales", "Value of paid orders in the online shop.", "sales"],
          ["Online shop orders", "Paid orders placed in the online shop.", "orders"],
        ], snapshot, "woocommerce")}

        {chartGroup("Amazon", [
          ["Amazon sales", "Value of products ordered on Amazon.", "sales"],
          ["Amazon orders", "Orders placed on Amazon.", "orders"],
          ["Amazon units sold", "Number of items ordered.", "units"],
          ["Amazon store visits", "Sessions on the Amazon listings.", "storeSessions"],
        ], snapshot, "amazon")}

        <CampaignBars campaigns={snapshot.campaigns} />

        <div className="grid gap-4 lg:grid-cols-2">
          <SourceTable title="This week by channel" data={snapshot.bySourceWeek} />
          <SourceTable title="This month by channel" data={snapshot.bySourceMonth} />
        </div>
      </div>

      <DashboardAssistant clientName={snapshot.clientName} insights={buildInsights(snapshot)} />
    </section>
  );
}
