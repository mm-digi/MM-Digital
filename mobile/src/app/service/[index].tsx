import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useContent } from "@/lib/content";
import { CONTACT, openPage } from "@/lib/links";
import { colors, fonts, radius, spacing } from "@/lib/theme";
import ScreenHeader from "@/components/ScreenHeader";

// One service from the Digital Services page: what it is, what's included,
// the stat, and a way to get started.
export default function ServiceScreen() {
  const { index } = useLocalSearchParams<{ index: string }>();
  const insets = useSafeAreaInsets();
  const { content } = useContent();
  const service = content?.services[Number(index)];

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.xl }]}
    >
      <ScreenHeader back="Explore" fallback="/explore" />
      {service ? (
        <>
          {service.photo ? <Image source={{ uri: service.photo }} style={styles.photo} /> : null}
          <View style={styles.titleRow}>
            {service.icon ? <Image source={{ uri: service.icon }} style={styles.icon} /> : null}
            <Text style={styles.title}>{service.title}</Text>
          </View>
          <Text style={styles.body}>{service.body}</Text>
          {service.stat ? (
            <View style={styles.stat}>
              <Text style={styles.statText}>{service.stat}</Text>
            </View>
          ) : null}
          <Text style={styles.subhead}>What&apos;s included</Text>
          {service.points.map((point) => (
            <View key={point} style={styles.point}>
              <Text style={styles.tick}>✓</Text>
              <Text style={styles.pointText}>{point}</Text>
            </View>
          ))}
          <View style={styles.buttons}>
            <Pressable style={styles.button} onPress={() => openPage(CONTACT.bookCall)} accessibilityRole="button">
              <Text style={styles.buttonText}>Book a free call</Text>
            </Pressable>
            <Pressable style={styles.outline} onPress={() => router.push("/ask")} accessibilityRole="button">
              <Text style={styles.outlineText}>Ask a question</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <Text style={styles.body}>This service couldn&apos;t be found.</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg },
  photo: { width: "100%", aspectRatio: 2, borderRadius: radius.lg, marginBottom: spacing.lg, backgroundColor: colors.card },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  icon: { width: 44, height: 44 },
  title: { flex: 1, color: colors.text, fontFamily: fonts.serif, fontSize: 26, lineHeight: 32 },
  body: { color: colors.textMuted, fontSize: 16, lineHeight: 24, marginTop: spacing.md },
  stat: {
    marginTop: spacing.lg,
    borderLeftWidth: 3,
    borderLeftColor: colors.pink,
    backgroundColor: "rgba(255,128,139,0.08)",
    borderRadius: radius.sm,
    padding: spacing.md,
  },
  statText: { color: colors.text, fontSize: 15, lineHeight: 22 },
  subhead: { color: colors.text, fontSize: 17, fontWeight: "700", marginTop: spacing.xl, marginBottom: spacing.sm },
  point: { flexDirection: "row", gap: spacing.sm, paddingVertical: 5 },
  tick: { color: colors.teal, fontWeight: "700" },
  pointText: { flex: 1, color: colors.textMuted, fontSize: 15, lineHeight: 21 },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.xl },
  button: { backgroundColor: colors.pink, borderRadius: radius.pill, paddingVertical: 12, paddingHorizontal: 20 },
  buttonText: { color: "#fff", fontWeight: "700" },
  outline: { backgroundColor: "#000", borderWidth: 1, borderColor: colors.teal, borderRadius: radius.pill, paddingVertical: 12, paddingHorizontal: 20 },
  outlineText: { color: colors.teal, fontWeight: "600" },
});
