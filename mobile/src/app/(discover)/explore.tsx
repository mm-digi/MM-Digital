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
import { colors, fonts, radius, spacing } from "@/lib/theme";

// "Explore MM Digital": the sales side of the app. Like a banking app's home,
// the things people come to do sit at the top (book a call, ask, email, call),
// with who we are, our work and free insights underneath.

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

const ACTIONS: { icon: string; label: string; onPress: () => void }[] = [
  { icon: "📅", label: "Book a free call", onPress: () => openPage(CONTACT.bookCall) },
  { icon: "💬", label: "Ask a question", onPress: () => router.push("/ask") },
  { icon: "✉️", label: "Email us", onPress: () => emailUs() },
  { icon: "📞", label: "Call us", onPress: () => callUs() },
];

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
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
              {content.services.map((service, index) => (
                <Pressable
                  key={service.title}
                  style={({ pressed }) => [styles.serviceCard, pressed && styles.pressed]}
                  onPress={() => router.push({ pathname: "/service/[index]", params: { index: String(index) } })}
                  accessibilityRole="button"
                >
                  {service.icon ? <Image source={{ uri: service.icon }} style={styles.serviceIcon} /> : null}
                  <Text style={styles.serviceTitle} numberOfLines={2}>
                    {twoLines(service.title)}
                  </Text>
                  {service.stat ? (
                    <Text style={styles.serviceStat} numberOfLines={3}>
                      {service.stat}
                    </Text>
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <View style={styles.section}>
            <View style={styles.pad}>
              <SectionHeading eyebrow="Our work" title="The work and the results" onSeeAll={() => router.push("/work")} />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
              {content.work.slice(0, 6).map((item) => (
                <Pressable
                  key={item.title}
                  style={({ pressed }) => [styles.workCard, pressed && styles.pressed]}
                  onPress={() => item.caseStudy && openPage(item.caseStudy, "Explore")}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.title}. Read the case study`}
                >
                  {item.photo ? <Image source={{ uri: item.photo }} style={styles.workPhoto} /> : null}
                  <View style={styles.workShade} />
                  <View style={styles.workBody}>
                    <Text style={styles.workTitle} numberOfLines={3}>
                      {item.title}
                    </Text>
                    <Text style={styles.workCta}>Read the case study ›</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <View style={[styles.section, styles.pad]}>
            <SectionHeading eyebrow="Free insights" title="Latest from the blog" onSeeAll={() => router.push("/blogs")} />
            {content.blogs.slice(0, 3).map((post) => (
              <Pressable
                key={post.url}
                style={({ pressed }) => [styles.blogRow, pressed && styles.pressed]}
                onPress={() => openPage(post.url, "Explore")}
                accessibilityRole="button"
              >
                {post.image ? <Image source={{ uri: post.image }} style={styles.blogImage} /> : null}
                <View style={{ flex: 1 }}>
                  <Text style={styles.blogTitle} numberOfLines={3}>
                    {post.title}
                  </Text>
                  {post.date ? <Text style={styles.blogDate}>{post.date}</Text> : null}
                </View>
              </Pressable>
            ))}
          </View>

          <View style={[styles.section, styles.pad]}>
            <View style={styles.academy}>
              <Text style={styles.badge}>Coming soon</Text>
              <Text style={styles.academyTitle}>MM Academy</Text>
              <Text style={styles.intro}>
                Step-by-step marketing courses from the MM Digital team, so you can learn to do more yourself.
              </Text>
            </View>
          </View>
        </>
      ) : null}

      <View style={[styles.section, styles.pad]}>
        <View style={styles.cta}>
          <Text style={styles.ctaTitle}>Ready to grow?</Text>
          <Text style={styles.intro}>
            Book a free strategy call and we&apos;ll show you where your next customers are coming from.
          </Text>
          <View style={styles.ctaRow}>
            <Pressable style={[styles.button, { marginTop: 0 }]} onPress={() => openPage(CONTACT.bookCall)} accessibilityRole="button">
              <Text style={styles.buttonText}>Book a free call</Text>
            </Pressable>
            <Image source={require("../../../assets/arrow.png")} style={styles.arrow} resizeMode="contain" accessible={false} />
          </View>
          <Text style={styles.contactLine}>
            {CONTACT.phoneDisplay} · {CONTACT.email}
          </Text>
        </View>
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
  serviceCard: {
    width: 170,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  serviceIcon: { width: 44, height: 44, marginBottom: spacing.sm },
  serviceTitle: { color: colors.text, fontSize: 16, fontWeight: "700" },
  serviceStat: { color: colors.textMuted, fontSize: 13, lineHeight: 18, marginTop: spacing.xs },
  workCard: { width: 260, height: 220, borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.card },
  workPhoto: { ...StyleSheet.absoluteFill },
  workShade: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.5)" },
  workBody: { flex: 1, justifyContent: "flex-end", padding: spacing.md },
  workTitle: { color: colors.text, fontFamily: fonts.serif, fontSize: 17, lineHeight: 22 },
  workCta: { color: colors.pink, fontWeight: "700", marginTop: spacing.xs },
  blogRow: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "center",
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
  },
  blogImage: { width: 84, height: 64, borderRadius: radius.sm, backgroundColor: colors.card },
  blogTitle: { color: colors.text, fontSize: 15, lineHeight: 20, fontWeight: "600" },
  blogDate: { color: colors.textFaint, fontSize: 12, marginTop: 4 },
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
  cta: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: "rgba(255,128,139,0.4)",
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  ctaTitle: { color: colors.text, fontFamily: fonts.serif, fontSize: 24 },
  ctaRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.md },
  arrow: { width: 80, height: 24, transform: [{ scaleX: -1 }] },
  button: {
    alignSelf: "flex-start",
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginTop: spacing.md,
  },
  buttonText: { color: "#fff", fontWeight: "700" },
  contactLine: { color: colors.textFaint, fontSize: 13, marginTop: spacing.md },
});
