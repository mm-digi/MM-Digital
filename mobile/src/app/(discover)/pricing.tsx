import { useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useContent } from "@/lib/content";
import { openPage } from "@/lib/links";
import type { Plan } from "@/lib/api";
import { colors, fonts, radius, spacing } from "@/lib/theme";
import GrowCta from "@/components/GrowCta";

// Our monthly packages and pricing FAQs, read from the website's Pricing page
// so prices here always match the site.

const GET_IN_TOUCH = "https://mm-digi.co.uk/get-in-touch/";
const PREVIEW_ITEMS = 6;

function PlanCard({ plan }: { plan: Plan }) {
  const [open, setOpen] = useState(false);
  const featured = !!plan.badge;
  const items = open ? plan.included : plan.included.slice(0, PREVIEW_ITEMS);
  const hasMore = plan.included.length > PREVIEW_ITEMS || plan.notIncluded.length > 0 || !!plan.details;

  return (
    <View style={[styles.plan, featured && styles.planFeatured]}>
      {plan.badge ? <Text style={styles.badge}>{plan.badge}</Text> : null}
      <Text style={styles.planName}>{plan.name}</Text>
      <Text style={styles.planTagline}>{plan.tagline}</Text>
      <View style={styles.priceRow}>
        {plan.from ? <Text style={styles.from}>From</Text> : null}
        <Text style={styles.price}>{plan.price}</Text>
        {plan.period ? <Text style={styles.period}>/ {plan.period}</Text> : null}
      </View>
      {plan.meta ? <Text style={styles.meta}>{plan.meta}</Text> : null}

      <Text style={styles.label}>{plan.includedLabel}</Text>
      {items.map((item) => (
        <View key={item} style={styles.item}>
          <Text style={styles.tick}>✓</Text>
          <Text style={styles.itemText}>{item}</Text>
        </View>
      ))}

      {open && plan.notIncluded.length ? (
        <>
          <Text style={[styles.label, styles.labelMuted]}>Not included at this tier</Text>
          {plan.notIncluded.map((item) => (
            <View key={item} style={styles.item}>
              <Text style={styles.cross}>–</Text>
              <Text style={[styles.itemText, styles.itemMuted]}>{item}</Text>
            </View>
          ))}
        </>
      ) : null}
      {open && plan.details ? <Text style={styles.details}>{plan.details}</Text> : null}

      {hasMore ? (
        <Pressable onPress={() => setOpen((value) => !value)} hitSlop={8} accessibilityRole="button" accessibilityState={{ expanded: open }}>
          <Text style={styles.more}>{open ? "Show less" : "See everything included"}</Text>
        </Pressable>
      ) : null}

      <Pressable
        style={({ pressed }) => [styles.button, !featured && styles.buttonGhost, pressed && { opacity: 0.85 }]}
        onPress={() => openPage(GET_IN_TOUCH, "Pricing")}
        accessibilityRole="button"
        accessibilityLabel={`Get started with ${plan.name}`}
      >
        <Text style={[styles.buttonText, !featured && styles.buttonGhostText]}>
          {plan.price === "Bespoke" ? "Enquire now" : "Get started"}
        </Text>
      </Pressable>
    </View>
  );
}

function Faq({ question, answer }: { question: string; answer: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.faq}>
      <Pressable
        style={styles.faqHead}
        onPress={() => setOpen((value) => !value)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Text style={styles.faqQuestion}>{question}</Text>
        <Text style={styles.faqToggle}>{open ? "−" : "+"}</Text>
      </Pressable>
      {open
        ? answer.map((paragraph) => (
            <Text key={paragraph.slice(0, 40)} style={styles.faqAnswer}>
              {paragraph}
            </Text>
          ))
        : null}
    </View>
  );
}

export default function PricingScreen() {
  const insets = useSafeAreaInsets();
  const { content, loading, error, reload } = useContent();
  const pricing = content?.pricing;

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.md }]}
      refreshControl={<RefreshControl refreshing={loading && !!content} onRefresh={reload} tintColor={colors.pink} />}
    >
      <Text style={styles.eyebrow}>Pricing</Text>
      <Text style={styles.title}>{pricing?.title || "Marketing Pricing Designed For Growth"}</Text>
      {pricing?.intro ? <Text style={styles.intro}>{pricing.intro}</Text> : null}

      {!pricing && loading ? <ActivityIndicator color={colors.pink} style={{ marginTop: spacing.xl }} /> : null}
      {!pricing && !loading ? (
        <View style={{ marginTop: spacing.md }}>
          <Text style={styles.intro}>{error || "Couldn't load our prices just now."}</Text>
          <Pressable style={styles.button} onPress={reload} accessibilityRole="button">
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {pricing?.plans.map((plan) => <PlanCard key={plan.name} plan={plan} />)}

      {pricing?.faqs.length ? (
        <>
          <Text style={[styles.eyebrow, styles.section]}>Pricing FAQs</Text>
          <Text style={styles.sectionTitle}>Questions about our pricing</Text>
          {pricing.faqs.map((faq) => (
            <Faq key={faq.question} question={faq.question} answer={faq.answer} />
          ))}
        </>
      ) : null}

      <View style={styles.section}>
        <GrowCta title="Not sure which plan?" body="Book a free strategy call and we'll help you pick, or build a bespoke retainer around you." />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xl },
  eyebrow: { color: colors.pink, fontSize: 12, fontWeight: "700", letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 },
  title: { color: colors.text, fontFamily: fonts.serif, fontSize: 28, lineHeight: 34 },
  intro: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: spacing.sm, marginBottom: spacing.lg },
  section: { marginTop: spacing.xl },
  sectionTitle: { color: colors.text, fontFamily: fonts.serif, fontSize: 21, marginBottom: spacing.md },
  plan: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  planFeatured: { borderColor: colors.pink, backgroundColor: "rgba(255,128,139,0.06)" },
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
    marginBottom: spacing.sm,
  },
  planName: { color: colors.text, fontFamily: fonts.serif, fontSize: 24 },
  planTagline: { color: colors.textMuted, fontSize: 14, marginTop: 2 },
  priceRow: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", gap: 6, marginTop: spacing.md },
  from: { color: colors.textMuted, fontSize: 14 },
  price: { color: colors.pink, fontFamily: fonts.serif, fontSize: 34 },
  period: { color: colors.textMuted, fontSize: 13 },
  meta: { color: colors.textFaint, fontSize: 13, marginTop: 4 },
  label: { color: colors.text, fontSize: 13, fontWeight: "700", marginTop: spacing.lg, marginBottom: spacing.xs },
  labelMuted: { color: colors.textFaint },
  item: { flexDirection: "row", gap: spacing.sm, paddingVertical: 3 },
  tick: { color: colors.pink, fontWeight: "700", width: 14 },
  cross: { color: colors.textFaint, width: 14 },
  itemText: { flex: 1, color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  itemMuted: { color: colors.textFaint },
  details: { color: colors.textMuted, fontSize: 14, lineHeight: 21, marginTop: spacing.md },
  more: { color: colors.pink, fontWeight: "600", marginTop: spacing.md },
  button: {
    alignSelf: "flex-start",
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginTop: spacing.lg,
  },
  buttonGhost: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.pink },
  buttonText: { color: "#fff", fontWeight: "700" },
  buttonGhostText: { color: colors.pink },
  faq: { borderTopWidth: 1, borderTopColor: colors.cardBorder },
  faqHead: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md },
  faqQuestion: { flex: 1, color: colors.text, fontSize: 15, fontWeight: "600", lineHeight: 21 },
  faqToggle: { color: colors.pink, fontSize: 22, width: 20, textAlign: "center" },
  faqAnswer: { color: colors.textMuted, fontSize: 14, lineHeight: 21, marginBottom: spacing.md },
});
