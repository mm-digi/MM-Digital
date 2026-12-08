import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { callUs, emailUs } from "@/lib/links";
import { useAuth } from "@/lib/auth-context";
import {
  absoluteUrl,
  fetchDashboard,
  type ClientSnapshot,
  type DashboardData,
  type DayPoint,
  type MetricTotals,
  type PeriodBlock,
} from "@/lib/api";
import { formatChange, formatDateRange, formatNumber } from "@/lib/format";
import { colors, fonts, radius, spacing } from "@/lib/theme";
import AskMM from "@/components/AskMM";
import ChannelTable from "@/components/ChannelTable";
import LineChart from "@/components/LineChart";
import LiveVisitors from "@/components/LiveVisitors";
import MonthlyHistory from "@/components/MonthlyHistory";
import StatTile from "@/components/StatTile";

// One client's dashboard, in the same order as the website: header, live
// visitors (where there's a feed), Performance snapshot, month by month,
// channel charts, campaigns, channel breakdowns, and the Ask MM chat.


const TILES: { key: keyof MetricTotals; label: string; prefix: string }[] = [
  { key: "sessions", label: "Website sessions", prefix: "" },
  { key: "spend", label: "Ad spend", prefix: "£" },
  { key: "clicks", label: "Clicks", prefix: "" },
  { key: "impressions", label: "Impressions", prefix: "" },
  { key: "reach", label: "Reach", prefix: "" },
  { key: "engagement", label: "Engagement", prefix: "" },
];

const CHART_GROUPS: {
  title: string;
  source: string;
  charts: [string, string, Exclude<keyof DayPoint, "date">][];
}[] = [
  {
    title: "Website",
    source: "ga4",
    charts: [
      ["Website views", "How many pages were viewed.", "pageviews"],
      ["Website sessions", "How many visits the website received.", "sessions"],
      ["Average website duration", "How long people stayed on the site.", "avgDuration"],
      ["New website users", "First-time visitors from Google Analytics.", "newUsers"],
    ],
  },
  {
    title: "Facebook",
    source: "facebook",
    charts: [
      ["Facebook page views", "Times people viewed the Facebook page.", "pageViews"],
      ["Facebook followers", "Total page followers.", "followers"],
      ["Facebook page impressions", "How often Facebook content was shown.", "impressions"],
      ["Facebook post reactions", "Reactions and engagement on posts.", "reactions"],
    ],
  },
  {
    title: "Instagram",
    source: "instagram",
    charts: [
      ["Instagram views", "How many times Instagram content was viewed.", "views"],
      ["Instagram followers", "Follower count from Instagram.", "followers"],
      ["Instagram reach", "Unique accounts reached.", "reach"],
      ["Instagram likes", "Likes on Instagram posts.", "likes"],
    ],
  },
  {
    title: "LinkedIn",
    source: "linkedin",
    charts: [
      ["LinkedIn page views", "Views of the LinkedIn page.", "pageViews"],
      ["LinkedIn total likes", "Likes on LinkedIn posts.", "likes"],
      ["LinkedIn impressions", "How often LinkedIn content was shown.", "impressions"],
      ["LinkedIn page engagement", "Shares, comments and other engagement.", "engagement"],
    ],
  },
  {
    title: "Facebook Ads",
    source: "facebook_ads",
    charts: [
      ["Ad spend over time", "Paid spend on Facebook Ads.", "spend"],
      ["Ad results over time", "Leads and conversions from ads.", "conversions"],
      ["Ad clicks over time", "Clicks on Facebook ads.", "clicks"],
      ["Ad impressions over time", "How often ads were shown.", "impressions"],
    ],
  },
  {
    title: "Online shop",
    source: "woocommerce",
    charts: [
      ["Online shop sales", "Value of paid orders in the online shop.", "sales"],
      ["Online shop orders", "Paid orders placed in the online shop.", "orders"],
    ],
  },
  {
    title: "Amazon",
    source: "amazon",
    charts: [
      ["Amazon sales", "Value of products ordered on Amazon.", "sales"],
      ["Amazon orders", "Orders placed on Amazon.", "orders"],
      ["Amazon units sold", "Number of items ordered.", "units"],
      ["Amazon store visits", "Sessions on the Amazon listings.", "storeSessions"],
    ],
  },
];

function emptySourceTotals(): MetricTotals {
  return { sessions: 0, spend: 0, clicks: 0, impressions: 0, reach: 0, engagement: 0, conversions: 0 };
}

function ChartGroups({ snapshot }: { snapshot: ClientSnapshot }) {
  return (
    <>
      {CHART_GROUPS.map((group) => {
        const sourceSeries = snapshot.seriesBySource[group.source];
        if (!sourceSeries) return null;
        const visible = group.charts.filter(([, , metric]) =>
          sourceSeries.some((point) => Number(point[metric] || 0) > 0)
        );
        if (!visible.length) return null;
        const sourceTotals = { [group.source]: snapshot.bySourceMonth[group.source] || emptySourceTotals() };
        return (
          <View key={group.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{group.title}</Text>
            <View style={styles.chartStack}>
              {visible.map(([chartTitle, description, metric]) => (
                <LineChart
                  key={chartTitle}
                  title={chartTitle}
                  description={description}
                  metric={metric}
                  prefix={metric === "spend" || metric === "sales" ? "£" : ""}
                  duration={metric === "avgDuration"}
                  series={sourceSeries}
                  seriesBySource={{ [group.source]: sourceSeries }}
                  bySource={sourceTotals}
                />
              ))}
            </View>
          </View>
        );
      })}
    </>
  );
}

function PeriodSection({ period, compare }: { period: PeriodBlock; compare: string }) {
  return (
    <View style={styles.section}>
      <Text style={styles.eyebrow}>{period.label}</Text>
      <Text style={styles.sectionSubtitle}>
        {formatDateRange(period.from, period.to)} · vs previous {compare}
      </Text>
      <View style={styles.tileGrid}>
        {TILES.map(({ key, label, prefix }) => (
          <StatTile
            key={key}
            label={label}
            value={`${prefix}${formatNumber(period.totals[key])}`}
            change={formatChange(period.totals[key], period.previous[key])}
          />
        ))}
      </View>
    </View>
  );
}

function Campaigns({ snapshot }: { snapshot: ClientSnapshot }) {
  if (!snapshot.campaigns.length) return null;
  const max = Math.max(...snapshot.campaigns.map((campaign) => campaign.conversions || campaign.clicks), 1);
  return (
    <View style={[styles.section, styles.card]}>
      <Text style={styles.cardTitle}>Ad leads by campaign</Text>
      <Text style={[styles.sectionSubtitle, { marginBottom: spacing.sm }]}>
        Results for each Facebook Ads campaign this month.
      </Text>
      {snapshot.campaigns.slice(0, 12).map((campaign) => {
        const results = campaign.conversions || campaign.clicks;
        return (
          <View key={campaign.name} style={styles.campaign}>
            <Text style={styles.campaignName} numberOfLines={2}>
              {campaign.name}
            </Text>
            <Text style={styles.campaignStats}>
              {results} results · £{campaign.spend.toFixed(0)}
            </Text>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${Math.max(2, (results / max) * 100)}%` }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Header({ data, title, onBack }: { data: DashboardData | null; title: string; onBack?: () => void }) {
  const auth = useAuth();
  const logo = absoluteUrl(data?.dashboard?.logo ?? null);
  return (
    <View style={styles.header}>
      <View style={styles.headerBar}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button">
            <Text style={styles.headerLink}>‹ All clients</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => router.replace("/")} hitSlop={12} accessibilityRole="button">
            <Text style={styles.headerLink}>‹ Home</Text>
          </Pressable>
        )}
        <Pressable onPress={() => auth.signOut()} hitSlop={12} accessibilityRole="button">
          <Text style={styles.headerLink}>Sign out</Text>
        </Pressable>
      </View>
      {logo ? (
        <Image source={{ uri: logo }} style={styles.logo} resizeMode="contain" accessibilityLabel={`${title} logo`} />
      ) : null}
      <Text style={styles.eyebrow}>Live updates</Text>
      <Text style={styles.title}>{data?.dashboard?.heading || title}</Text>
      <View style={styles.contactRow}>
        <Pressable style={styles.callButton} onPress={callUs} accessibilityRole="button">
          <Text style={styles.callText}>Speak to us</Text>
        </Pressable>
        <Pressable
          style={styles.outlineButton}
          onPress={() => emailUs(`Question about ${title}'s dashboard`)}
          accessibilityRole="button"
        >
          <Text style={styles.outlineText}>Email us</Text>
        </Pressable>
        <Pressable style={styles.outlineButton} onPress={() => router.push("/ask")} accessibilityRole="button">
          <Text style={styles.outlineText}>Ask a question</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function Dashboard({ slug, onBack }: { slug?: string; onBack?: () => void }) {
  const auth = useAuth();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { token, signOut } = auth;

  const load = useCallback(
    async (silent = false) => {
      if (!token) return;
      if (!silent) setLoading(true);
      const result = await fetchDashboard(token, slug);
      if (!result.ok) {
        setError(result.error);
        if (result.unauthorized) await signOut();
      } else {
        const { ok: _ok, ...rest } = result;
        setData(rest);
        setError("");
      }
      setLoading(false);
      setRefreshing(false);
    },
    [token, slug, signOut]
  );

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.pink} size="large" />
      </View>
    );
  }

  if (error && !data) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.retryButton} onPress={() => load()}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
        {onBack ? (
          <Pressable onPress={onBack} style={{ marginTop: spacing.md }}>
            <Text style={styles.headerLink}>‹ All clients</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  if (!data || !token) return null;
  const { snapshot } = data;
  const updated = snapshot.updatedAt
    ? new Date(snapshot.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })
    : "waiting for first sync";

  return (
    <View style={styles.flex}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + 96 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load(true);
            }}
            tintColor={colors.pink}
          />
        }
      >
        <Header data={data} title={snapshot.clientName} onBack={onBack} />

        {data.dashboard?.liveVisitors ? <LiveVisitors token={token} slug={data.dashboard.slug} /> : null}

        <View style={styles.section}>
          <Text style={styles.eyebrow}>Live reporting</Text>
          <Text style={styles.sectionTitle}>Performance snapshot</Text>
          <Text style={styles.summary}>{data.summary}</Text>
          <Text style={styles.updated}>Updated {updated}.</Text>
        </View>

        <PeriodSection period={snapshot.week} compare="week" />
        <PeriodSection period={snapshot.month} compare="month" />

        {data.history ? <MonthlyHistory months={data.history} /> : null}

        <ChartGroups snapshot={snapshot} />

        <Campaigns snapshot={snapshot} />

        <View style={styles.section}>
          <ChannelTable title="This week by channel" data={snapshot.bySourceWeek} />
          <ChannelTable title="This month by channel" data={snapshot.bySourceMonth} />
        </View>

        <Text style={styles.note}>
          This dashboard gives you a quick, helpful snapshot. Figures can sometimes be delayed or vary slightly depending on
          when each platform sends its data. Your full picture is always in your monthly report. Any questions, just get
          in touch.
        </Text>
      </ScrollView>

      <AskMM clientName={snapshot.clientName} insights={data.insights} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  errorText: { color: colors.textMuted, textAlign: "center", marginBottom: spacing.md },
  retryButton: {
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    paddingVertical: 12,
    paddingHorizontal: spacing.lg,
  },
  retryText: { color: "#fff", fontWeight: "700" },
  header: {
    marginBottom: spacing.xl,
  },
  headerBar: { flexDirection: "row", justifyContent: "space-between", marginBottom: spacing.md },
  headerLink: { color: colors.textMuted, fontSize: 14 },
  logo: { width: 160, height: 64, marginBottom: spacing.md },
  eyebrow: {
    color: colors.pink,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  title: { color: colors.text, fontSize: 26, fontFamily: fonts.serif, lineHeight: 32 },
  contactRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, marginTop: spacing.md },
  callButton: {
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  outlineButton: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    borderRadius: radius.pill,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  outlineText: { color: colors.text, fontWeight: "600" },
  callText: { color: "#fff", fontWeight: "700" },
  section: { marginBottom: spacing.xl },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: "700", marginBottom: 2 },
  sectionSubtitle: { color: colors.textMuted, fontSize: 13, marginBottom: spacing.md },
  summary: { color: colors.textMuted, fontSize: 15, lineHeight: 23, marginTop: spacing.sm },
  updated: { color: colors.textFaint, fontSize: 12, marginTop: spacing.sm },
  chartStack: { gap: spacing.sm, marginTop: spacing.sm },
  tileGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: "700", marginBottom: 2 },
  campaign: { paddingVertical: spacing.xs },
  campaignName: { color: colors.text, fontSize: 14 },
  campaignStats: { color: colors.pink, fontSize: 13, marginTop: 2, marginBottom: 4 },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.1)" },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.pink },
  note: { color: colors.textFaint, fontSize: 12, lineHeight: 18 },
});
