import { Image, Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useContent } from "@/lib/content";
import { openPage } from "@/lib/links";
import { colors, fonts, radius, spacing } from "@/lib/theme";
import ScreenHeader from "@/components/ScreenHeader";

// Every published blog post. New posts appear here as soon as they go live on
// the website.
export default function BlogsScreen() {
  const insets = useSafeAreaInsets();
  const { content } = useContent();
  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.xl }]}
    >
      <ScreenHeader back="Explore" fallback="/explore" />
      <Text style={styles.eyebrow}>Free insights</Text>
      <Text style={styles.title}>The MM Digital blog</Text>
      <Text style={styles.intro}>Practical marketing advice for small businesses, every month.</Text>
      {content?.blogs.map((post) => (
        <Pressable
          key={post.url}
          style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
          onPress={() => openPage(post.url, "Blog")}
          accessibilityRole="button"
        >
          {post.image ? <Image source={{ uri: post.image }} style={styles.image} /> : null}
          {post.date ? <Text style={styles.date}>{post.date}</Text> : null}
          <Text style={styles.cardTitle}>{post.title}</Text>
          <Text style={styles.excerpt} numberOfLines={3}>
            {post.excerpt}
          </Text>
          <Text style={styles.read}>Read article ›</Text>
        </Pressable>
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
    paddingBottom: spacing.md,
  },
  image: { width: "100%", aspectRatio: 1.9, backgroundColor: "#111" },
  date: { color: colors.textFaint, fontSize: 12, marginTop: spacing.md, marginHorizontal: spacing.md },
  cardTitle: { color: colors.text, fontFamily: fonts.serif, fontSize: 18, lineHeight: 24, marginTop: 4, marginHorizontal: spacing.md },
  excerpt: { color: colors.textMuted, fontSize: 14, lineHeight: 20, marginTop: spacing.xs, marginHorizontal: spacing.md },
  read: { color: colors.pink, fontWeight: "700", marginTop: spacing.sm, marginHorizontal: spacing.md },
});
