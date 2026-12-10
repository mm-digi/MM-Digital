import { useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { sendQuestion } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CONTACT, callUs, emailUs, openPrivacyPolicy } from "@/lib/links";
import { colors, fonts, radius, spacing } from "@/lib/theme";
import ScreenHeader from "@/components/ScreenHeader";

// "Ask us a question": goes to info@ as an email, like the website's contact
// form. Signed-in clients are named in the email so the team knows who it is.
export default function AskScreen() {
  const insets = useSafeAreaInsets();
  const { token, name: clientName } = useAuth();
  const opened = useRef(Date.now());
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSend() {
    if (!name.trim() || !email.trim() || !message.trim()) {
      setError("Please add your name, email and question.");
      return;
    }
    setSending(true);
    setError("");
    const result = await sendQuestion(
      { name: name.trim(), email: email.trim(), phone: phone.trim(), message: message.trim(), _hp: "", _t: Date.now() - opened.current },
      token
    );
    setSending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSent(true);
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader />
        <Text style={styles.eyebrow}>We&apos;re here to help</Text>
        <Text style={styles.title}>Ask us a question</Text>

        {sent ? (
          <View style={styles.sent}>
            <Text style={styles.sentTitle}>Thanks, {name.split(" ")[0]}!</Text>
            <Text style={styles.intro}>
              Your question is with the team. We&apos;ll reply to {email} as soon as we can, usually the same working day.
            </Text>
            <Pressable
              style={[styles.button, { marginTop: spacing.lg }]}
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
              accessibilityRole="button"
            >
              <Text style={styles.buttonText}>Done</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={styles.intro}>
              {token && clientName
                ? `Questions about your results, your marketing or anything else. We'll know it's from ${clientName}.`
                : "Thinking about a new website, ads, social or anything else? Ask away and we'll get back to you."}
            </Text>

            <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
            />
            <Field
              label="Phone (optional)"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
            />
            <Field label="Your question" value={message} onChangeText={setMessage} multiline />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable
              style={[styles.button, sending && { opacity: 0.6 }]}
              onPress={onSend}
              disabled={sending}
              accessibilityRole="button"
            >
              {sending ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Send question</Text>}
            </Pressable>
            <Text style={styles.privacyNote}>
              We only use your details to reply to you. See our{" "}
              <Text style={styles.link} onPress={openPrivacyPolicy} accessibilityRole="link">
                privacy policy
              </Text>
              .
            </Text>

            <Text style={styles.or}>Prefer to talk?</Text>
            <View style={styles.alt}>
              <Pressable onPress={callUs} hitSlop={8} accessibilityRole="button">
                <Text style={styles.link}>Call {CONTACT.phoneDisplay}</Text>
              </Pressable>
              <Pressable onPress={() => emailUs()} hitSlop={8} accessibilityRole="button">
                <Text style={styles.link}>Email {CONTACT.email}</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, multiline, ...props }: { label: string; multiline?: boolean } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && styles.multiline]}
        placeholderTextColor={colors.textFaint}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        {...props}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg },
  eyebrow: { color: colors.pink, fontSize: 12, fontWeight: "700", letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 },
  title: { color: colors.text, fontFamily: fonts.serif, fontSize: 28, lineHeight: 34 },
  intro: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: spacing.sm, marginBottom: spacing.lg },
  field: { marginBottom: spacing.md },
  label: { color: colors.text, fontSize: 14, marginBottom: spacing.xs },
  input: {
    backgroundColor: colors.inputBackground,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.sm,
    color: colors.text,
    fontSize: 16,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
  },
  multiline: { minHeight: 130 },
  error: { color: colors.danger, marginBottom: spacing.md },
  button: { backgroundColor: colors.pink, borderRadius: radius.pill, paddingVertical: 14, alignItems: "center" },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  privacyNote: { color: colors.textFaint, fontSize: 13, lineHeight: 19, textAlign: "center", marginTop: spacing.md },
  or: { color: colors.textMuted, textAlign: "center", marginTop: spacing.xl },
  alt: { alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  link: { color: colors.pink, fontWeight: "600" },
  sent: { marginTop: spacing.md },
  sentTitle: { color: colors.text, fontFamily: fonts.serif, fontSize: 22 },
});
