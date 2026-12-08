import { useState } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { WebView } from "react-native-webview";
import * as WebBrowser from "expo-web-browser";
import { colors, radius, spacing } from "@/lib/theme";
import ScreenHeader from "@/components/ScreenHeader";

// A page from mm-digi.co.uk (a blog post or case study) shown inside the app,
// using the website's own mobile layout with its menu and footer hidden, so
// it reads as part of the app.

const SITE_HOST = "mm-digi.co.uk";

const HIDE_SITE_CHROME = `
(function () {
  var css = 'header.wp-block-template-part, footer.wp-block-template-part { display: none !important; }'
    + 'html { --mm-header-h: 0px !important; scroll-padding-top: 0 !important; }'
    + 'html, body { background: #000 !important; }';
  var style = document.createElement('style');
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);
})();
true;
`;

function isSitePage(url: string) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return host === SITE_HOST;
  } catch {
    return false;
  }
}

export default function SitePageScreen() {
  const { url, back } = useLocalSearchParams<{ url: string; back?: string }>();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const safeUrl = url && isSitePage(url) ? url : `https://${SITE_HOST}/`;

  return (
    <View style={[styles.flex, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.header}>
        <ScreenHeader back={back || "Back"} fallback="/explore" />
      </View>
      {Platform.OS === "web" ? (
        // The website can't be framed inside another page (its security
        // headers), and react-native-webview has no web version, so the
        // browser preview links out instead. On phones the page loads in-app.
        <View style={styles.webFallback}>
          <Text style={styles.webText}>Pages from mm-digi.co.uk open inside the app on a phone.</Text>
          <Pressable style={styles.webButton} onPress={() => Linking.openURL(safeUrl)} accessibilityRole="link">
            <Text style={styles.webButtonText}>Open page</Text>
          </Pressable>
        </View>
      ) : (
        <WebView
          source={{ uri: safeUrl }}
          style={styles.flex}
          containerStyle={{ backgroundColor: colors.background }}
          injectedJavaScriptBeforeContentLoaded={HIDE_SITE_CHROME}
          injectedJavaScript={HIDE_SITE_CHROME}
          onLoadEnd={() => setLoading(false)}
          contentInset={{ bottom: insets.bottom }}
          allowsBackForwardNavigationGestures
          decelerationRate="normal"
          originWhitelist={["https://*", "mailto:*", "tel:*"]}
          onShouldStartLoadWithRequest={(request) => {
            const next = request.url;
            if (next.startsWith("tel:") || next.startsWith("mailto:")) {
              Linking.openURL(next);
              return false;
            }
            if (isSitePage(next) || next === "about:blank") return true;
            // Client websites and anything else open in the in-app browser.
            if (request.isTopFrame !== false && /^https?:/.test(next)) {
              WebBrowser.openBrowserAsync(next, { controlsColor: colors.pink, toolbarColor: colors.background });
              return false;
            }
            return true;
          }}
        />
      )}
      {loading && Platform.OS !== "web" ? (
        <View style={styles.loading} pointerEvents="none">
          <ActivityIndicator color={colors.pink} size="large" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.lg },
  webFallback: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg, gap: spacing.md },
  webText: { color: colors.textMuted, textAlign: "center" },
  webButton: { backgroundColor: colors.pink, borderRadius: radius.pill, paddingVertical: 12, paddingHorizontal: 20 },
  webButtonText: { color: "#fff", fontWeight: "700" },
  loading: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
});
