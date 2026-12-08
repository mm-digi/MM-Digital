import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, spacing } from "@/lib/theme";
import SiteWebView from "@/components/SiteWebView";

// A Discover tab that shows a website page (About us, Pricing) in the site's
// own mobile layout, so it always matches the website.
export default function SiteTab({ title, url }: { title: string; url: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.flex, { paddingTop: insets.top + spacing.sm }]}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <SiteWebView url={url} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  title: {
    color: colors.text,
    fontFamily: fonts.serif,
    fontSize: 22,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.cardBorder,
  },
});
