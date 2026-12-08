import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import Svg, { Defs, Line, Path, Pattern, Rect, Text as SvgText } from "react-native-svg";
import type { MonthBlock, MonthTotals } from "@/lib/api";
import { SOURCE_LABELS, sourceOrder } from "@/lib/sources";
import { colors, radius, spacing } from "@/lib/theme";

// The website's "Month by month" section: calendar months compared with the
// month before, a measure picker, and a by-channel breakdown for the month
// you tap.

type MetricKey = keyof MonthTotals;

const METRICS: { key: MetricKey; label: string; money?: boolean; note?: string }[] = [
  { key: "sessions", label: "Website visits" },
  { key: "impressions", label: "Impressions" },
  { key: "reach", label: "Reach" },
  { key: "engagement", label: "Engagement" },
  { key: "followers", label: "Followers", note: "Followers at the end of each month." },
  { key: "clicks", label: "Clicks" },
  { key: "spend", label: "Ad spend", money: true },
];

const CHART = { left: 44, right: 6, top: 10, bottom: 24, height: 190 };

function formatNumber(value: number, money = false) {
  const prefix = money ? "£" : "";
  if (!value) return `${prefix}0`;
  if (value >= 1_000_000) return `${prefix}${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}m`;
  if (value >= 1_000) return `${prefix}${(value / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return `${prefix}${value.toLocaleString("en-GB", { maximumFractionDigits: money ? 0 : 1 })}`;
}

function changeText(current: number, previous: number | undefined) {
  if (previous === undefined || (!previous && !current)) return "–";
  if (!previous) return "▲ new";
  const pct = ((current - previous) / previous) * 100;
  if (Math.abs(pct) < 1) return "no change";
  if (pct >= 200) return `▲ ${Math.floor(current / previous)}x`;
  return `${pct > 0 ? "▲" : "▼"} ${Math.abs(pct).toFixed(0)}%`;
}

function shortDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

function partialNote(block: MonthBlock) {
  if (block.partial === "start") return `From ${shortDate(block.from)}`;
  if (block.partial === "current") return `So far, to ${shortDate(block.to)}`;
  return null;
}

function niceMax(value: number) {
  if (value <= 0) return 1;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  return Math.ceil(value / magnitude) * magnitude;
}

function MonthBars({
  months,
  metric,
  selected,
  onSelect,
}: {
  months: MonthBlock[];
  metric: (typeof METRICS)[number];
  selected: number;
  onSelect: (index: number) => void;
}) {
  const [width, setWidth] = useState(320);
  const onLayout = (event: LayoutChangeEvent) => setWidth(Math.max(240, Math.round(event.nativeEvent.layout.width)));
  const { left, right, top, bottom, height } = CHART;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const max = niceMax(Math.max(...months.map((block) => block.totals[metric.key]), 1));
  const slot = plotWidth / months.length;
  const barWidth = Math.min(40, slot * 0.6);

  return (
    <View onLayout={onLayout}>
      <Svg width={width} height={height}>
        <Defs>
          <Pattern id="partial" width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <Rect width={6} height={6} fill="rgba(255,128,139,0.35)" />
            <Line x1={0} y1={0} x2={0} y2={6} stroke={colors.pink} strokeWidth={2} />
          </Pattern>
        </Defs>
        {[0, max / 2, max].map((tick) => {
          const y = top + plotHeight - (tick / max) * plotHeight;
          return (
            <Line key={`g${tick}`} x1={left} x2={left + plotWidth} y1={y} y2={y} stroke="rgba(255,255,255,0.08)" />
          );
        })}
        {[0, max / 2, max].map((tick) => {
          const y = top + plotHeight - (tick / max) * plotHeight;
          return (
            <SvgText key={`t${tick}`} x={left - 6} y={y + 4} textAnchor="end" fill={colors.textMuted} fontSize={10}>
              {formatNumber(tick, metric.money)}
            </SvgText>
          );
        })}
        {months.map((block, index) => {
          const value = block.totals[metric.key];
          const barHeight = Math.max(value ? 2 : 0, (value / max) * plotHeight);
          const x = left + slot * index + (slot - barWidth) / 2;
          const y = top + plotHeight - barHeight;
          const r = Math.min(4, barHeight / 2, barWidth / 2);
          const isSelected = index === selected;
          return (
            <Path
              key={block.month}
              d={`M${x},${top + plotHeight} V${y + r} Q${x},${y} ${x + r},${y} H${x + barWidth - r} Q${x + barWidth},${y} ${x + barWidth},${y + r} V${top + plotHeight} Z`}
              fill={block.partial ? "url(#partial)" : colors.pink}
              opacity={isSelected ? 1 : 0.7}
              stroke={isSelected ? colors.text : "none"}
              strokeWidth={isSelected ? 2 : 0}
            />
          );
        })}
        {months.map((block, index) => (
          <SvgText
            key={`l${block.month}`}
            x={left + slot * index + slot / 2}
            y={height - 6}
            textAnchor="middle"
            fill={index === selected ? colors.text : colors.textMuted}
            fontSize={11}
          >
            {block.short}
          </SvgText>
        ))}
      </Svg>
      {/* Tap targets: the whole column for each month, laid over the chart. */}
      <View style={[StyleSheet.absoluteFill, { flexDirection: "row", paddingLeft: left, paddingRight: right }]}>
        {months.map((block, index) => (
          <Pressable
            key={block.month}
            style={{ flex: 1 }}
            onPress={() => onSelect(index)}
            accessibilityRole="button"
            accessibilityLabel={`${block.label}: ${formatNumber(block.totals[metric.key], metric.money)}`}
          />
        ))}
      </View>
    </View>
  );
}

function MonthChannels({ block }: { block: MonthBlock }) {
  const channels = Object.entries(block.bySource)
    .sort(([a], [b]) => sourceOrder(a) - sourceOrder(b))
    .map(([source, totals]) => [source, METRICS.filter(({ key }) => totals[key] > 0), totals] as const)
    .filter(([, columns]) => columns.length);
  if (!channels.length) return null;
  return (
    <View style={styles.channelGrid}>
      {channels.map(([source, columns, totals]) => (
        <View key={source} style={styles.channel}>
          <Text style={styles.channelName}>{SOURCE_LABELS[source] || source}</Text>
          {columns.map((column) => (
            <View key={column.key} style={styles.channelRow}>
              <Text style={styles.channelLabel}>{column.label}</Text>
              <Text style={styles.channelValue}>
                {formatNumber(totals[column.key], column.money)}
                {block.previous ? (
                  <Text style={styles.channelChange}>
                    {"  "}
                    {changeText(totals[column.key], block.bySourcePrevious[source]?.[column.key] ?? 0)}
                  </Text>
                ) : null}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export default function MonthlyHistory({ months }: { months: MonthBlock[] }) {
  const metrics = METRICS.filter(({ key }) => months.some((block) => block.totals[key] > 0));
  const [metricKey, setMetricKey] = useState<MetricKey>(metrics[0]?.key ?? "sessions");
  const [selected, setSelected] = useState(months.length - 1);
  const metric = metrics.find((item) => item.key === metricKey) ?? metrics[0];
  if (!metric || months.length < 2) return null;
  const block = months[Math.min(selected, months.length - 1)];
  const current = months.find((item) => item.partial === "current");

  return (
    <View style={styles.section}>
      <Text style={styles.eyebrow}>Over time</Text>
      <Text style={styles.sectionTitle}>Month by month</Text>
      <Text style={styles.intro}>
        How each calendar month compares with the one before.
        {current ? ` ${current.label.split(" ")[0]} is still in progress, so it's compared with the same days of the month before.` : ""}
        {" "}Tap a month to see it by channel.
      </Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {metrics.map((item) => {
          const active = item.key === metric.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setMetricKey(item.key)}
              style={[styles.chip, active && styles.chipActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={styles.chipText}>{item.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{metric.label}</Text>
        <Text style={styles.muted}>{metric.note ? `${metric.note} ` : ""}Striped bars are part months.</Text>
        <MonthBars months={months} metric={metric} selected={selected} onSelect={setSelected} />
        <View style={styles.selectedRow}>
          <Text style={styles.selectedLabel}>{block.label}</Text>
          <Text style={styles.selectedValue}>{formatNumber(block.totals[metric.key], metric.money)}</Text>
          <Text style={styles.muted}>
            {changeText(block.totals[metric.key], block.previous?.[metric.key])}
            {block.previous ? ` vs ${block.partial === "current" ? "same days last month" : "the month before"}` : ""}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{block.label} by channel</Text>
        <Text style={[styles.muted, { marginBottom: spacing.sm }]}>
          {partialNote(block) ? `${partialNote(block)}. ` : ""}
          {block.previous
            ? `Arrows compare with ${block.partial === "current" ? "the same days of the month before" : "the month before"}.`
            : "There's no full month before this one to compare with."}
        </Text>
        <MonthChannels block={block} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: spacing.xl, gap: spacing.sm },
  eyebrow: { color: colors.pink, fontSize: 12, fontWeight: "700", letterSpacing: 2, textTransform: "uppercase" },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: "700" },
  intro: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  chips: { gap: spacing.xs, paddingVertical: spacing.xs },
  chip: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    borderRadius: radius.pill,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  chipActive: { backgroundColor: colors.pink, borderColor: colors.pink },
  chipText: { color: colors.text, fontSize: 13 },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: "700", marginBottom: 2 },
  muted: { color: colors.textFaint, fontSize: 12 },
  selectedRow: { marginTop: spacing.sm, alignItems: "center" },
  selectedLabel: { color: colors.textMuted, fontSize: 13 },
  selectedValue: { color: colors.pink, fontSize: 22, fontWeight: "700", marginVertical: 2 },
  channelGrid: { gap: spacing.sm },
  channel: { borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", borderRadius: radius.sm, padding: spacing.sm },
  channelName: { color: colors.text, fontWeight: "700", marginBottom: 4 },
  channelRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  channelLabel: { color: colors.textMuted, fontSize: 13 },
  channelValue: { color: colors.text, fontSize: 13, fontWeight: "700" },
  channelChange: { color: colors.textMuted, fontWeight: "400", fontSize: 12 },
});
