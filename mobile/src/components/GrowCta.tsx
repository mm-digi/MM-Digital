import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { CONTACT, openPage } from "@/lib/links";
import { colors, fonts, radius, spacing } from "@/lib/theme";

// The "Ready to grow?" card that closes each Discover tab.
export default function GrowCta({
  title = "Ready to grow?",
  body = "Book a free strategy call and we'll show you where your next customers are coming from.",
}: {
  title?: string;
  body?: string;
}) {
  return (
    <View style={styles.cta}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      <View style={styles.row}>
        <Pressable
          style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
          onPress={() => openPage(CONTACT.bookCall)}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>Book a free call</Text>
        </Pressable>
        <Image source={require("../../assets/arrow.png")} style={styles.arrow} resizeMode="contain" accessible={false} />
      </View>
      <Text style={styles.contact}>
        {CONTACT.phoneDisplay} · {CONTACT.email}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cta: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: "rgba(255,128,139,0.4)",
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  title: { color: colors.text, fontFamily: fonts.serif, fontSize: 24 },
  body: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.md },
  button: { backgroundColor: colors.pink, borderRadius: radius.pill, paddingVertical: 12, paddingHorizontal: 20 },
  buttonText: { color: "#fff", fontWeight: "700" },
  arrow: { width: 80, height: 24, transform: [{ scaleX: -1 }] },
  contact: { color: colors.textFaint, fontSize: 13, marginTop: spacing.md },
});
