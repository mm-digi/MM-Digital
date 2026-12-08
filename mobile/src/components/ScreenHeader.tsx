import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { colors, spacing } from "@/lib/theme";

// Back link for screens inside the Explore path.
export default function ScreenHeader({ back = "Back", fallback = "/" }: { back?: string; fallback?: "/" | "/explore" }) {
  return (
    <View style={styles.bar}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
        hitSlop={12}
        accessibilityRole="button"
      >
        <Text style={styles.back}>‹ {back}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", marginBottom: spacing.md },
  back: { color: colors.textMuted, fontSize: 15 },
});
