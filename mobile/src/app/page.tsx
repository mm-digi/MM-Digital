import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { colors, spacing } from "@/lib/theme";
import ScreenHeader from "@/components/ScreenHeader";
import SiteWebView from "@/components/SiteWebView";

// A blog post or case study from mm-digi.co.uk, opened from inside the app.
export default function SitePageScreen() {
  const { url, back } = useLocalSearchParams<{ url: string; back?: string }>();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.flex, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.header}>
        <ScreenHeader back={back || "Back"} fallback="/explore" />
      </View>
      <SiteWebView url={url || ""} bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.lg },
});
