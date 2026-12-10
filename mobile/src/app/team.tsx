import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing } from "@/lib/theme";
import ScreenHeader from "@/components/ScreenHeader";
import SiteWebView from "@/components/SiteWebView";

// Team HQ for MM Digital staff: the website's /team-access dashboard, inside
// the app. It asks for the usual staff login the first time, then remembers it.
export default function TeamScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.flex, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.header}>
        <ScreenHeader back="Home" fallback="/" />
      </View>
      <SiteWebView url="https://mm-digi.co.uk/team-access/" bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.lg },
});
