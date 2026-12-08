import { useEffect, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import { fetchLiveVisitors, type LivePage, type LiveVisitors as Visitors } from "@/lib/api";
import { colors, radius, spacing } from "@/lib/theme";
import StatTile from "@/components/StatTile";

// People on the client's website right now, from their own cookie-free counter
// (Pebble Brook). Refreshes every 30 seconds while the app is open.
export default function LiveVisitors({ token, slug }: { token: string; slug: string }) {
  const [data, setData] = useState<Visitors | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stop = false;
    const load = async () => {
      if (AppState.currentState !== "active") return;
      const result = await fetchLiveVisitors(token, slug);
      if (stop) return;
      if (result.ok) {
        const { ok: _ok, ...visitors } = result;
        setData(visitors);
        setFailed(false);
      } else {
        setFailed(true);
      }
    };
    load();
    const id = setInterval(load, 30_000);
    const sub = AppState.addEventListener("change", (state) => state === "active" && load());
    return () => {
      stop = true;
      clearInterval(id);
      sub.remove();
    };
  }, [token, slug]);

  // Feed not set up or down: the rest of the dashboard carries on without it.
  if (!data && failed) return null;

  const stats: [string, number | undefined][] = [
    ["On the website now", data?.now],
    ["In the last 30 minutes", data?.last30],
    ["Today", data?.today],
    ["Yesterday", data?.yesterday],
  ];
  const time = data ? new Date(data.at).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" }) : null;
  const lists: [string, LivePage[], string][] = data
    ? [
        ["Looking at now", data.pagesNow, "Nobody is on the website at the moment."],
        ["Most visited today", data.pagesToday, "No visits yet today."],
      ]
    : [];

  return (
    <View style={styles.section}>
      <Text style={styles.eyebrow}>Right now</Text>
      <Text style={styles.sectionTitle}>Live website visitors</Text>
      <Text style={styles.intro}>
        Everyone on the website and booking pages, counted without cookies, so these are higher than Google Analytics.
      </Text>
      <Text style={styles.muted}>{time ? `Updates every 30 seconds, last at ${time}.` : "Loading…"}</Text>
      <View style={styles.tileGrid}>
        {stats.map(([label, value]) => (
          <StatTile key={label} label={label} value={value === undefined ? "–" : String(value)} />
        ))}
      </View>
      {lists.map(([title, pages, empty]) => (
        <View key={title} style={styles.card}>
          <Text style={styles.cardTitle}>{title}</Text>
          {pages.length === 0 ? (
            <Text style={styles.intro}>{empty}</Text>
          ) : (
            pages.slice(0, 8).map((page) => (
              <View key={page.path} style={styles.row}>
                <Text style={styles.pageName} numberOfLines={1}>
                  {page.name}
                </Text>
                <Text style={styles.people}>{page.people}</Text>
              </View>
            ))
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: spacing.xl, gap: spacing.sm },
  eyebrow: { color: colors.pink, fontSize: 12, fontWeight: "700", letterSpacing: 2, textTransform: "uppercase" },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: "700" },
  intro: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  muted: { color: colors.textFaint, fontSize: 12 },
  tileGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: "700", marginBottom: spacing.xs },
  row: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm, paddingVertical: 3 },
  pageName: { color: colors.textMuted, fontSize: 14, flex: 1 },
  people: { color: colors.pink, fontSize: 14, fontWeight: "700" },
});
