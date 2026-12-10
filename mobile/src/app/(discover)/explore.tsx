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
import { useAuth } from "@/lib/auth-context";
import { useContent } from "@/lib/content";
import { CONTACT, callUs, emailUs, openPage } from "@/lib/links";
import GrowCta from "@/components/GrowCta";
import { colors, fonts, radius, spacing } from "@/lib/theme";

// "Explore MM Digital": the front page of the Discover tabs. Like a banking
// app's home, the things people come to do sit at the top (book a call, ask,
// email, call), then what we do, what clients say and what's coming. Our work,
// the blog, about us and pricing each have their own tab.

function SectionHeading({ eyebrow, title, onSeeAll }: { eyebrow: string; title: string; onSeeAll?: () => void }) {
  return (
    <View style={styles.sectionHead}>
      <View style={{ flex: 1 }}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {onSeeAll ? (
        <Pressable onPress={onSeeAll} hitSlop={10} accessibilityRole="button">
          <Text style={styles.seeAll}>See all ›</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// "£3.3M+ revenue generated" -> "£3.3M+" over "Revenue generated", so the
// three homepage figures sit side by side as matching tiles.
// Short titles always split after the first word ("Social / Media", "UX / & UI")
// so the cards line up; longer ones wrap on their own.
function twoLines(title: string) {
  return title.split(" ").length <= 3 ? title.replace(" ", "\n") : title;
}

function splitProof(text: string) {
  const match = text.match(/[£$€]?\d[\d.,]*\s?[KkMm]?\+?/);
  if (!match) return { figure: text, label: "" };
  const rest = text.replace(match[0], " ").replace(/\s+/g, " ").trim();
  return { figure: match[0].trim(), label: rest.charAt(0).toUpperCase() + rest.slice(1) };
}

const REVIEW_WIDTH = 280;

const ACTIONS: { icon: string; label: string; onPress: () => void }[] = [
  { icon: "📅", label: "Book a free call", onPress: () => openPage(CONTACT.bookCall) },
  { icon: "💬", label: "Ask a question", onPress: () => router.push("/ask") },
  { icon: "✉️", label: "Email\nus", onPress: () => emailUs() },
  { icon: "📞", label: "Call\nus", onPress: () => callUs() },
];

// The "Coming soon" MM Academy card is hidden for the App Store review (Apple
// can flag placeholder sections as unfinished). Set to true to bring it back.
const SHOW_ACADEMY = false;

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { content, error, loading, reload } = useContent();

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={{ paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.xl }}
      refreshControl={<RefreshControl refreshing={loading && !!content} onRefresh={reload} tintColor={colors.pink} />}
    >
      <View style={[styles.pad, styles.topBar]}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} hitSlop={12}>
          <Text style={styles.topLink}>‹ Home</Text>
        </Pressable>
        <Pressable onPress={() => router.push(token ? "/dashboard" : "/login")} hitSlop={12}>
          <Text style={styles.topLinkPink}>{token ? "Your dashboard" : "Client login"}</Text>
        </Pressable>
      </View>

      <View style={styles.pad}>
        <Text style={styles.eyebrow}>MM Digital</Text>
        <Text style={styles.hero} numberOfLines={1} adjustsFontSizeToFit>
          Your Digital Growth Partner
        </Text>
        <Text style={styles.intro}>
          {content?.intro || "We help ambitious brands scale through strategy, design and performance marketing."}
        </Text>
        {content?.proof.length ? (
          <View style={styles.proofRow}>
            {content.proof.map((item) => {
              const { figure, label } = splitProof(item);
              return (
                <View key={item} style={styles.proof} accessible accessibilityLabel={item}>
                  <Text style={styles.proofFigure} numberOfLines={1} adjustsFontSizeToFit>
                    {figure}
                  </Text>
                  <Text style={styles.proofLabel}>{label.replace(" ", "\n")}</Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </View>

      <View style={[styles.pad, styles.actions]}>
        {ACTIONS.map((action) => (
          <Pressable
            key={action.label}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            onPress={action.onPress}
            accessibilityRole="button"
          >
            <Text style={styles.actionIcon}>{action.icon}</Text>
            <Text style={styles.actionLabel}>{action.label}</Text>
          </Pressable>
        ))}
      </View>

      {!content && loading ? <ActivityIndicator color={colors.pink} style={{ marginTop: spacing.xl }} /> : null}
      {!content && error ? (
        <View style={styles.pad}>
          <Text style={styles.intro}>{error}</Text>
          <Pressable style={styles.button} onPress={reload}>
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {content ? (
        <>
          <View style={styles.section}>
            <View style={styles.pad}>
              <SectionHeading eyebrow="What we do" title="Everything you need to grow" />
            </View>
            <View style={[styles.pad, styles.grid]}>
              {content.services.map((service, index) => (
                <Pressable
                  key={service.title}
                  style={({ pressed }) => [styles.serviceCard, pressed && styles.pressed]}
                  onPress={() => router.push({ pathname: "/service/[index]", params: { index: String(index) } })}
                  accessibilityRole="button"
                >
                  {service.icon ? <Image source={{ uri: service.icon }} style={styles.serviceIcon} /> : null}
                  <Text style={styles.serviceTitle} numberOfLines={3}>
                    {twoLines(service.title)}
                  </Text>
                </Pressable>
              ))}
              {/* Fills the last gap in the grid (full width if the services
                  ever come to an even number) and catches anyone who hasn't
                  spotted what they need. */}
              <Pressable
                style={({ pressed }) => [
                  styles.serviceCard,
                  styles.askCard,
                  content.services.length % 2 === 0 && styles.askCardWide,
                  pressed && styles.pressed,
                ]}
                onPress={() => router.push("/ask")}
                accessibilityRole="button"
                accessibilityLabel="Not sure what you need? Ask us a question"
              >
                <Text style={styles.askIcon}>💬</Text>
                <Text style={styles.askTitle}>Not sure what{"\n"}you need?</Text>
                <Text style={styles.askCta}>Ask us ›</Text>
              </Pressable>
            </View>
          </View>

          {content.reviews?.reviews.length ? (
            <View style={styles.section}>
              <View style={styles.pad}>
                <SectionHeading eyebrow="Testimonials" title="What our clients say" />
                {content.reviews.rating ? (
                  <View style={styles.rating}>
                    <Text style={styles.stars}>★★★★★</Text>
                    <Text style={styles.ratingText}>{content.reviews.rating}</Text>
                  </View>
                ) : null}
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.rail}
                snapToInterval={REVIEW_WIDTH + spacing.sm}
                decelerationRate="fast"
              >
                {content.reviews.reviews.map((review) => (
                  <View key={review.name} style={styles.review}>
                    <Text style={styles.quoteMark}>“</Text>
                    <Text style={styles.quote} numberOfLines={7}>
                      {review.quote}
                    </Text>
                    <Text style={styles.reviewer}>{review.name}</Text>
                    {review.role ? <Text style={styles.reviewerRole}>{review.role}</Text> : null}
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {SHOW_ACADEMY ? (
          <View style={[styles.section, styles.pad]}>
            <View style={styles.academy}>
              <Text style={styles.badge}>Coming soon</Text>
              <Text style={styles.academyTitle}>MM Academy</Text>
              <Text style={styles.intro}>
                Step-by-step marketing courses from the MM Digital team, so you can learn to do more yourself.
              </Text>
            </View>
          </View>
          ) : null}
        </>
      ) : null}

      <View style={[styles.section, styles.pad]}>
        <GrowCta />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  pad: { paddingHorizontal: spacing.lg },
  topBar: { flexDirection: "row", justifyContent: "space-between", marginBottom: spacing.lg },
  topLink: { color: colors.textMuted, fontSize: 15 },
  topLinkPink: { color: colors.pink, fontSize: 15, fontWeight: "600" },
  eyebrow: { color: colors.pink, fontSize: 12, fontWeight: "700", letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 },
  hero: { color: colors.text, fontFamily: fonts.serif, fontSize: 30, lineHeight: 36 },
  intro: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: spacing.sm },
  proofRow: { flexDirection: "row", gap: spacing.xs, marginTop: spacing.md },
  proof: {
    flex: 1,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,128,139,0.5)",
    backgroundColor: "rgba(255,128,139,0.08)",
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: 6,
  },
  proofFigure: { color: colors.pink, fontFamily: fonts.serif, fontSize: 20 },
  proofLabel: { color: colors.text, fontSize: 12, textAlign: "center", marginTop: 2 },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
  action: {
    flex: 1,
    alignItems: "center",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: 4,
  },
  actionIcon: { fontSize: 22 },
  actionLabel: { color: colors.text, fontSize: 12, textAlign: "center", marginTop: 6 },
  pressed: { opacity: 0.8 },
  section: { marginTop: spacing.xl },
  sectionHead: { flexDirection: "row", alignItems: "flex-end", marginBottom: spacing.md },
  sectionTitle: { color: colors.text, fontFamily: fonts.serif, fontSize: 21 },
  seeAll: { color: colors.pink, fontWeight: "600" },
  rail: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  serviceCard: {
    width: "48.5%",
    minHeight: 120,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  serviceIcon: { width: 40, height: 40, marginBottom: spacing.sm },
  serviceTitle: { color: colors.text, fontSize: 15, fontWeight: "700", lineHeight: 20 },
  askCard: { backgroundColor: colors.pink, borderColor: colors.pink },
  askCardWide: { width: "100%" },
  askIcon: { fontSize: 28, height: 40, marginBottom: spacing.sm },
  askTitle: { color: "#000", fontSize: 15, fontWeight: "700", lineHeight: 20 },
  askCta: { color: "#000", fontSize: 14, fontWeight: "700", marginTop: spacing.xs },
  rating: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: -spacing.xs, marginBottom: spacing.md },
  stars: { color: colors.pink, fontSize: 16, letterSpacing: 2 },
  ratingText: { color: colors.textMuted, fontSize: 13 },
  review: {
    width: REVIEW_WIDTH,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  quoteMark: { color: colors.pink, fontFamily: fonts.serif, fontSize: 40, lineHeight: 40, height: 28 },
  quote: { color: colors.text, fontSize: 15, lineHeight: 22 },
  reviewer: { color: colors.text, fontWeight: "700", marginTop: spacing.md },
  reviewerRole: { color: colors.textFaint, fontSize: 13, marginTop: 2 },
  academy: {
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderStyle: "dashed",
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  badge: {
    alignSelf: "flex-start",
    color: "#000",
    backgroundColor: colors.pink,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    borderRadius: radius.pill,
    overflow: "hidden",
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  academyTitle: { color: colors.text, fontFamily: fonts.serif, fontSize: 22, marginTop: spacing.sm },
  button: {
    alignSelf: "flex-start",
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginTop: spacing.md,
  },
  buttonText: { color: "#fff", fontWeight: "700" },
});
