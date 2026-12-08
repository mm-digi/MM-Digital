import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useContent } from "@/lib/content";
import { openPage } from "@/lib/links";
import { colors, fonts, radius, spacing } from "@/lib/theme";
import ScreenHeader from "@/components/ScreenHeader";

// Every case study from the Our Work page.
export default function WorkScreen() {
  const insets = useSafeAreaInsets();
  const { content } = useContent();
  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.xl }]}
    >
      <ScreenHeader back="Explore" fallback="/explore" />
      <Text style={styles.eyebrow}>Our work</Text>
      <Text style={styles.title}>The work and the results</Text>
      <Text style={styles.intro}>Real brands we&apos;ve helped grow. Tap one to read the full case study.</Text>
      {content?.work.map((item) => (
        <View key={item.title} style={styles.card}>
          <Pressable onPress={() => item.caseStudy && openPage(item.caseStudy, "Our work")} accessibilityRole="button">
            {item.photo ? <Image source={{ uri: item.photo }} style={styles.photo} /> : null}
            <Text style={styles.cardTitle}>{item.title}</Text>
          </Pressable>
          <View style={styles.links}>
            {item.caseStudy ? (
              <Pressable onPress={() => openPage(item.caseStudy!, "Our work")} hitSlop={8} accessibilityRole="button">
                <Text style={styles.link}>Read the case study ›</Text>
              </Pressable>
            ) : null}
            {item.website ? (
              <Pressable onPress={() => openPage(item.website!)} hitSlop={8} accessibilityRole="button">
                <Text style={styles.linkMuted}>Visit site ↗</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg },
  eyebrow: { color: colors.pink, fontSize: 12, fontWeight: "700", letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 },
  title: { color: colors.text, fontFamily: fonts.serif, fontSize: 28, lineHeight: 34 },
  intro: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: spacing.sm, marginBottom: spacing.lg },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    overflow: "hidden",
    marginBottom: spacing.md,
  },
  photo: { width: "100%", aspectRatio: 1.8, backgroundColor: "#111" },
  cardTitle: { color: colors.text, fontFamily: fonts.serif, fontSize: 18, lineHeight: 24, padding: spacing.md, paddingBottom: 0 },
  links: { flexDirection: "row", gap: spacing.lg, padding: spacing.md },
  link: { color: colors.pink, fontWeight: "700" },
  linkMuted: { color: colors.textMuted },
});
