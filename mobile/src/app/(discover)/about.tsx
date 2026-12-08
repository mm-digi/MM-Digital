import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useContent } from "@/lib/content";
import { colors, fonts, radius, spacing } from "@/lib/theme";
import GrowCta from "@/components/GrowCta";

// Who we are: the story, the team, our mission, values and process, read from
// the website's About Us page so it stays in step with the site.
export default function AboutScreen() {
  const insets = useSafeAreaInsets();
  const { content, loading, error, reload } = useContent();
  const about = content?.about;

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.md }]}
      refreshControl={<RefreshControl refreshing={loading && !!content} onRefresh={reload} tintColor={colors.pink} />}
    >
      <Text style={styles.eyebrow}>About us</Text>
      <Text style={styles.title}>{about?.title || "We Create Massive\nDigital Strategies"}</Text>
      <Text style={styles.intro}>
        {about?.intro || "Digital marketing agency based in Exeter, working across the UK & Europe."}
      </Text>

      {!about && loading ? <ActivityIndicator color={colors.pink} style={{ marginTop: spacing.xl }} /> : null}
      {!about && !loading ? (
        <View>
          <Text style={styles.body}>{error || "Couldn't load this page just now."}</Text>
          <Pressable style={styles.retry} onPress={reload} accessibilityRole="button">
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {about ? (
        <>
          {about.teamPhoto ? (
            <Image
              source={{ uri: about.teamPhoto }}
              style={styles.teamPhoto}
              accessibilityLabel={`The MM Digital team: ${about.team.map((p) => p.name).join(", ")}`}
            />
          ) : null}
          {about.story.map((paragraph) => (
            <Text key={paragraph.slice(0, 40)} style={styles.body}>
              {paragraph}
            </Text>
          ))}

          <Text style={[styles.eyebrow, styles.section]}>The team</Text>
          <Text style={styles.sectionTitle}>Meet the people behind your growth</Text>
        </>
      ) : null}
      {about ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.railOut} contentContainerStyle={styles.rail}>
          {about.team.map((person) => (
            <View key={person.name} style={styles.person}>
              {person.photo ? (
                <Image source={{ uri: person.photo }} style={styles.face} accessibilityLabel={`Photo of ${person.name}`} />
              ) : null}
              <View style={styles.personBody}>
                <Text style={styles.personName}>{person.name}</Text>
                <Text style={styles.personRole}>{person.role}</Text>
                <Text style={styles.personBio}>{person.bio}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      ) : null}

      {about ? (
        <>
          <View style={[styles.mission, styles.section]}>
            <Text style={styles.eyebrow}>Our mission</Text>
            <Text style={styles.missionText}>{about.mission}</Text>
          </View>
          {about.overview ? <Text style={styles.body}>{about.overview}</Text> : null}

          <Text style={[styles.eyebrow, styles.section]}>Our values</Text>
          <Text style={styles.sectionTitle}>What we stand for</Text>
          {about.values.map((value) => (
            <View key={value.title} style={styles.card}>
              <Text style={styles.cardTitle}>{value.title}</Text>
              <Text style={styles.cardText}>{value.text}</Text>
            </View>
          ))}

          <Text style={[styles.eyebrow, styles.section]}>Our process</Text>
          <Text style={styles.sectionTitle}>From concept to conversion</Text>
          {about.process.map((step, index) => (
            <View key={step.title} style={styles.step}>
              <Text style={styles.stepNum}>{String(index + 1).padStart(2, "0")}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{step.title}</Text>
                <Text style={styles.cardText}>{step.text}</Text>
              </View>
            </View>
          ))}
        </>
      ) : null}

      <View style={styles.section}>
        <GrowCta title="Let's work together" body="Tell us about your business and we'll build a plan around your goals." />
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
  body: { color: colors.textMuted, fontSize: 15, lineHeight: 23, marginBottom: spacing.md },
  section: { marginTop: spacing.xl },
  sectionTitle: { color: colors.text, fontFamily: fonts.serif, fontSize: 21, marginBottom: spacing.md },
  teamPhoto: { width: "100%", aspectRatio: 2.2, borderRadius: radius.lg, backgroundColor: colors.card, marginBottom: spacing.lg },
  railOut: { marginHorizontal: -spacing.lg },
  rail: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  person: {
    width: 250,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  face: { width: "100%", aspectRatio: 1, backgroundColor: "#111" },
  personBody: { padding: spacing.md },
  personName: { color: colors.text, fontFamily: fonts.serif, fontSize: 18 },
  personRole: { color: colors.pink, fontSize: 13, fontWeight: "600", marginTop: 2 },
  personBio: { color: colors.textMuted, fontSize: 14, lineHeight: 20, marginTop: spacing.sm },
  mission: {
    backgroundColor: "rgba(255,128,139,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,128,139,0.4)",
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  missionText: { color: colors.text, fontFamily: fonts.serif, fontSize: 18, lineHeight: 26, marginTop: spacing.xs },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: "700" },
  cardText: { color: colors.textMuted, fontSize: 14, lineHeight: 21, marginTop: spacing.xs },
  step: {
    flexDirection: "row",
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
  },
  stepNum: { color: colors.pink, fontFamily: fonts.serif, fontSize: 26, width: 40 },
  retry: { alignSelf: "flex-start", backgroundColor: colors.pink, borderRadius: radius.pill, paddingVertical: 10, paddingHorizontal: 18 },
  retryText: { color: "#fff", fontWeight: "700" },
});
