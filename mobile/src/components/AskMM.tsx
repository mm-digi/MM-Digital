import { useEffect, useRef, useState } from "react";
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Insight } from "@/lib/api";
import { colors, radius, spacing } from "@/lib/theme";

// The website's "Ask MM" chat: ready-made questions with answers worked out on
// the server from the same figures the dashboard shows (no AI yet).

type Message = { from: "client" | "mm"; lines: string[] };

const PHONE = "07880601123";

function Avatar() {
  return (
    <View style={styles.avatar}>
      <Text style={styles.avatarText}>MM</Text>
    </View>
  );
}

function Chat({ clientName, insights, onClose }: { clientName: string; insights: Insight[]; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [asked, setAsked] = useState<string[]>([]);
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { from: "mm", lines: [`Hi ${clientName} 👋`, "I can answer questions about your latest marketing results. What would you like to know?"] },
  ]);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function ask(insight: Insight) {
    setAsked((current) => [...current, insight.id]);
    setMessages((current) => [...current, { from: "client", lines: [insight.question] }]);
    setTyping(true);
    timer.current = setTimeout(() => {
      setTyping(false);
      setMessages((current) => [...current, { from: "mm", lines: insight.answer }]);
    }, 900);
  }

  const remaining = insights.filter((insight) => !asked.includes(insight.id));

  return (
    <View style={[styles.sheet, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.sm }]}>
      <View style={styles.header}>
        <Avatar />
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>MM Assistant</Text>
          <Text style={styles.headerStatus}>Instant answers from your figures</Text>
        </View>
        <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
          <Text style={styles.close}>Close</Text>
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={styles.messages}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((message, index) =>
          message.from === "mm" ? (
            <View key={index} style={styles.mmRow}>
              <Avatar />
              <View style={styles.mmBubble}>
                {message.lines.map((line, lineIndex) => (
                  <Text key={lineIndex} style={styles.mmText}>
                    {line}
                  </Text>
                ))}
              </View>
            </View>
          ) : (
            <View key={index} style={styles.clientRow}>
              <View style={styles.clientBubble}>
                <Text style={styles.clientText}>{message.lines[0]}</Text>
              </View>
            </View>
          )
        )}

        {typing ? (
          <View style={styles.mmRow}>
            <Avatar />
            <View style={styles.mmBubble}>
              <Text style={styles.mmText}>…</Text>
            </View>
          </View>
        ) : remaining.length ? (
          <View style={styles.questions}>
            {remaining.map((insight) => (
              <Pressable key={insight.id} onPress={() => ask(insight)} style={styles.question} accessibilityRole="button">
                <Text style={styles.questionText}>{insight.question}</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={styles.mmRow}>
            <Avatar />
            <View style={styles.mmBubble}>
              <Text style={styles.mmText}>
                That’s everything for now. If you’d like to talk it through,{" "}
                <Text style={styles.link} onPress={() => Linking.openURL(`tel:${PHONE}`)}>
                  give us a call
                </Text>
                .
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

export default function AskMM({ clientName, insights }: { clientName: string; insights: Insight[] }) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  if (!insights.length) return null;
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={[styles.fab, { bottom: insets.bottom + spacing.md }]}
        accessibilityRole="button"
        accessibilityLabel="Ask MM about your results"
      >
        <Text style={styles.fabText}>💬 Ask MM</Text>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <Chat clientName={clientName} insights={insights} onClose={() => setOpen(false)} />
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: "absolute",
    right: spacing.md,
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    paddingVertical: 12,
    paddingHorizontal: 20,
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  fabText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  sheet: { flex: 1, backgroundColor: "#0d0d0d" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  headerTitle: { color: colors.text, fontWeight: "700", fontSize: 15 },
  headerStatus: { color: colors.textMuted, fontSize: 12 },
  close: { color: colors.textMuted, fontSize: 15 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.pink,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  messages: { padding: spacing.md, gap: spacing.sm },
  mmRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.xs },
  mmBubble: {
    maxWidth: "80%",
    backgroundColor: "#1f1f1f",
    borderRadius: 18,
    borderBottomLeftRadius: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 6,
  },
  mmText: { color: "#e6e6e6", fontSize: 15, lineHeight: 22 },
  clientRow: { flexDirection: "row", justifyContent: "flex-end" },
  clientBubble: {
    maxWidth: "80%",
    backgroundColor: colors.pink,
    borderRadius: 18,
    borderBottomRightRadius: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  clientText: { color: "#fff", fontSize: 15, lineHeight: 22 },
  questions: { alignItems: "flex-end", gap: spacing.xs, paddingTop: 4 },
  question: {
    maxWidth: "85%",
    borderWidth: 1,
    borderColor: colors.pink,
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  questionText: { color: colors.pink, fontSize: 14, textAlign: "right" },
  link: { color: colors.pink, textDecorationLine: "underline" },
});
