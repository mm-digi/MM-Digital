import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useAuth } from "@/lib/auth-context";
import StarField from "@/components/StarField";
import { colors, fonts, radius, spacing } from "@/lib/theme";

// The front door: the logo and two paths, one for clients (their live
// dashboard) and one for everyone else (who we are, our work, insights, help).
export default function WelcomeScreen() {
  const { token, isLoading } = useAuth();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.flex}>
    <StarField />
    <ScrollView
      style={styles.transparent}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl }]}
    >
      <View style={styles.brand}>
        <Image
          source={require("../../assets/logo-mark.png")}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="MM Digital"
        />
        <Text style={styles.tagline}>Your Digital Growth Partner</Text>
      </View>

      <View style={styles.paths}>
        <Pressable
          style={({ pressed }) => [styles.card, styles.cardPrimary, pressed && styles.pressed]}
          onPress={() => router.push(token ? "/dashboard" : "/login")}
          disabled={isLoading}
          accessibilityRole="button"
          accessibilityLabel={token ? "Open your dashboard" : "Client login"}
        >
          <Text style={styles.eyebrowDark}>For our clients</Text>
          <Text style={styles.cardTitleDark}>{token ? "Your Dashboard" : "Client login"}</Text>
          <Text style={styles.cardBodyDark}>
            See your live results, ask us anything and get straight through to the team.
          </Text>
          <Text style={styles.cardCtaDark}>{token ? "Open dashboard ›" : "Log in ›"}</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          onPress={() => router.push("/explore")}
          accessibilityRole="button"
          accessibilityLabel="Explore MM Digital"
        >
          <Text style={styles.eyebrow}>Discover more</Text>
          <Text style={styles.cardTitle}>Explore MM Digital</Text>
          <Text style={styles.cardBody}>
            What we do, the results we get for brands like yours, free marketing insights, and a quick way to ask us a
            question.
          </Text>
          <View style={styles.ctaRow}>
            <Text style={styles.cardCta}>Take a look</Text>
            <Image source={require("../../assets/arrow.png")} style={styles.arrow} resizeMode="contain" accessible={false} />
          </View>
        </Pressable>
      </View>

      <Pressable
        style={({ pressed }) => [styles.staff, pressed && styles.pressed]}
        onPress={() => router.push("/team")}
        accessibilityRole="button"
        accessibilityLabel="Staff login to Team HQ"
      >
        <Text style={styles.staffText}>MM Digital team? Staff login ›</Text>
      </Pressable>
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  transparent: { flex: 1, backgroundColor: "transparent" },
  scroll: { flexGrow: 1, justifyContent: "center", padding: spacing.lg },
  brand: { alignItems: "center", marginBottom: spacing.xl },
  logo: { width: 220, height: 152 },
  tagline: {
    color: colors.text,
    fontFamily: fonts.serif,
    fontSize: 22,
    textAlign: "center",
    marginTop: spacing.md,
  },
  paths: { gap: spacing.md },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  cardPrimary: { backgroundColor: colors.pink, borderColor: colors.pink },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  eyebrow: { color: colors.pink, fontSize: 12, fontWeight: "700", letterSpacing: 2, textTransform: "uppercase" },
  eyebrowDark: { color: "#fff", fontSize: 12, fontWeight: "700", letterSpacing: 2, textTransform: "uppercase" },
  cardTitle: { color: colors.text, fontFamily: fonts.serif, fontSize: 24, marginTop: 6 },
  cardTitleDark: { color: "#000", fontFamily: fonts.serif, fontSize: 24, marginTop: 6 },
  cardBody: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: spacing.sm },
  cardBodyDark: { color: "rgba(0,0,0,0.75)", fontSize: 15, lineHeight: 22, marginTop: spacing.sm },
  cardCta: { color: colors.pink, fontWeight: "700" },
  cardCtaDark: { color: "#000", fontWeight: "700", marginTop: spacing.md },
  ctaRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
  arrow: { width: 72, height: 22 },
  staff: { alignSelf: "center", marginTop: spacing.xl, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  staffText: { color: colors.textMuted, fontSize: 14, fontWeight: "600" },
});
