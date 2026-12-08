import { StyleSheet, Text, View } from "react-native";
import type { MetricTotals } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { SOURCE_LABELS, sourceOrder } from "@/lib/sources";
import { colors, radius, spacing } from "@/lib/theme";

const COLUMNS: { key: keyof MetricTotals; label: string; prefix: string }[] = [
  { key: "sessions", label: "Sessions", prefix: "" },
  { key: "spend", label: "Spend", prefix: "£" },
  { key: "clicks", label: "Clicks", prefix: "" },
  { key: "impressions", label: "Impressions", prefix: "" },
  { key: "reach", label: "Reach", prefix: "" },
  { key: "engagement", label: "Engagement", prefix: "" },
];

// One card per channel listing only the figures it actually has, so channels
// that don't report a measure don't leave gaps or 0s behind (as on the website).
export default function ChannelTable({ title, data }: { title: string; data: Record<string, MetricTotals> }) {
  const channels = Object.entries(data)
    .sort(([a], [b]) => sourceOrder(a) - sourceOrder(b))
    .map(([source, totals]) => [source, COLUMNS.filter(({ key }) => totals[key] > 0), totals] as const)
    .filter(([, columns]) => columns.length);
  if (!channels.length) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.grid}>
        {channels.map(([source, columns, totals]) => (
          <View key={source} style={styles.channel}>
            <Text style={styles.channelName}>{SOURCE_LABELS[source] || source}</Text>
            {columns.map(({ key, label, prefix }) => (
              <View key={key} style={styles.row}>
                <Text style={styles.label}>{label}</Text>
                <Text style={styles.value}>
                  {prefix}
                  {formatNumber(totals[key])}
                </Text>
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  title: { color: colors.text, fontSize: 16, fontWeight: "700", marginBottom: spacing.sm },
  grid: { gap: spacing.sm },
  channel: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  channelName: { color: colors.text, fontWeight: "700", marginBottom: 4 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  label: { color: colors.textMuted, fontSize: 13 },
  value: { color: colors.pink, fontSize: 13, fontWeight: "700" },
});
