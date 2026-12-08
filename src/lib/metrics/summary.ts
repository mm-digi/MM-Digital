import type { DayPoint, MetricTotals, PeriodBlock } from "@/lib/metrics/snapshot";

// The plain-English paragraph at the top of a dashboard's Performance snapshot.
// Shared by the website and the mobile app so both say the same thing.

export function formatNumber(value: number) {
  if (!value) return "0";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}m`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  if (Number.isInteger(value)) return value.toLocaleString("en-GB");
  return value.toLocaleString("en-GB", { maximumFractionDigits: 2 });
}

export function change(current: number, previous: number) {
  if (!previous && !current) return "–";
  if (!previous) return "new";
  const pct = ((current - previous) / previous) * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(0)}%`;
}

function joinAnd(parts: string[]) {
  if (parts.length <= 1) return parts[0] || "";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

export function buildSummary(
  name: string,
  week: PeriodBlock,
  month: PeriodBlock,
  bySourceWeek: Record<string, MetricTotals>,
  amazon: DayPoint[] = [],
  shop: DayPoint[] = []
) {
  const amazonWeek = amazon.slice(-7);
  const amazonSales = amazonWeek.reduce((sum, point) => sum + point.sales, 0);
  const amazonOrders = amazonWeek.reduce((sum, point) => sum + point.orders, 0);
  const shopWeek = shop.slice(-7);
  const shopSales = shopWeek.reduce((sum, point) => sum + point.sales, 0);
  const shopOrders = shopWeek.reduce((sum, point) => sum + point.orders, 0);
  const weekParts: string[] = [];
  if (week.totals.sessions) {
    weekParts.push(
      `${formatNumber(week.totals.sessions)} website sessions (${change(week.totals.sessions, week.previous.sessions)} vs last week)`
    );
  }
  const instagram = bySourceWeek.instagram;
  if (instagram?.reach) weekParts.push(`${formatNumber(instagram.reach)} Instagram reach`);
  const facebook = bySourceWeek.facebook;
  if (facebook?.impressions) weekParts.push(`${formatNumber(facebook.impressions)} Facebook impressions`);
  if (week.totals.spend) weekParts.push(`£${formatNumber(week.totals.spend)} in ad spend`);
  if (week.totals.clicks) weekParts.push(`${formatNumber(week.totals.clicks)} clicks`);
  if (week.totals.engagement && !instagram?.reach && !facebook?.impressions) {
    weekParts.push(`${formatNumber(week.totals.engagement)} social engagements`);
  }
  if (shopSales) {
    weekParts.push(`£${formatNumber(shopSales)} in online shop sales from ${formatNumber(shopOrders)} order${shopOrders === 1 ? "" : "s"}`);
  }
  if (amazonSales) {
    weekParts.push(`£${formatNumber(amazonSales)} in Amazon sales from ${formatNumber(amazonOrders)} order${amazonOrders === 1 ? "" : "s"}`);
  }

  const monthParts: string[] = [];
  if (month.totals.sessions) monthParts.push(`${formatNumber(month.totals.sessions)} website sessions`);
  if (month.totals.impressions) monthParts.push(`${formatNumber(month.totals.impressions)} impressions`);
  if (month.totals.spend) monthParts.push(`£${formatNumber(month.totals.spend)} ad spend`);

  let text = weekParts.length
    ? `This week, ${name} recorded ${joinAnd(weekParts)}.`
    : `This week’s figures for ${name} are still coming in.`;
  if (monthParts.length) {
    text += ` Over the last 30 days, that includes ${joinAnd(monthParts)}.`;
  }
  text += ` These numbers update automatically each morning from Google Analytics, Facebook, Instagram${shop.length ? ", the online shop" : ""}${amazon.length ? ", Amazon" : ""} and ads.`;
  return text;
}
