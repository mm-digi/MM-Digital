import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useAuth } from "@/lib/auth-context";
import { absoluteUrl, fetchClients, type DashboardInfo } from "@/lib/api";
import { colors, radius, spacing } from "@/lib/theme";
import Dashboard from "@/components/Dashboard";

// The signed-in side: a client goes straight to their own dashboard; MM
// Digital staff get a list of every client to choose from.
export default function DashboardHomeScreen() {
  const auth = useAuth();
  const insets = useSafeAreaInsets();
  const [staff, setStaff] = useState<boolean | null>(null);
  const [clients, setClients] = useState<DashboardInfo[]>([]);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const { token, isLoading, signOut } = auth;

  const load = useCallback(async () => {
    if (!token) return;
    const result = await fetchClients(token);
    if (!result.ok) {
      setError(result.error);
      if (result.unauthorized) await signOut();
    } else {
      setStaff(result.staff);
      setClients(result.clients);
      setError("");
    }
    setRefreshing(false);
  }, [token, signOut]);

  useEffect(() => {
    if (isLoading) return;
    if (!token) {
      router.replace("/");
      return;
    }
    load();
  }, [isLoading, token, load]);

  if (!token) return null;

  if (error && staff === null) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.retryButton} onPress={load}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  if (staff === null) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.pink} size="large" />
      </View>
    );
  }

  if (!staff) return <Dashboard />;

  const needle = query.trim().toLowerCase();
  const shown = needle ? clients.filter((client) => client.name.toLowerCase().includes(needle)) : clients;

  return (
    <FlatList
      style={styles.flex}
      contentContainerStyle={[styles.list, { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.xl }]}
      data={shown}
      keyExtractor={(client) => client.slug}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
          tintColor={colors.pink}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={styles.headerBar}>
            <Pressable onPress={() => router.replace("/")} hitSlop={12} accessibilityRole="button">
              <Text style={styles.signOut}>‹ Home</Text>
            </Pressable>
            <Pressable onPress={() => signOut()} hitSlop={12} accessibilityRole="button">
              <Text style={styles.signOut}>Sign out</Text>
            </Pressable>
          </View>
          <Text style={styles.eyebrow}>Team access</Text>
          <Text style={styles.title}>Client dashboards</Text>
          <Text style={styles.subtitle}>
            {clients.length} clients. Tap one to open their live dashboard.
          </Text>
          <TextInput
            style={styles.search}
            value={query}
            onChangeText={setQuery}
            placeholder="Search clients"
            placeholderTextColor={colors.textFaint}
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
            accessibilityLabel="Search clients"
          />
        </View>
      }
      ListEmptyComponent={<Text style={styles.subtitle}>No clients match “{query}”.</Text>}
      renderItem={({ item }) => {
        const logo = absoluteUrl(item.logo);
        return (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => router.push({ pathname: "/client/[slug]", params: { slug: item.slug } })}
            accessibilityRole="button"
            accessibilityLabel={`Open ${item.name}'s dashboard`}
          >
            <View style={styles.logoBox}>
              {logo ? (
                <Image source={{ uri: logo }} style={styles.logo} resizeMode="contain" />
              ) : (
                <Text style={styles.initial}>{item.name.charAt(0)}</Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              {item.liveVisitors ? <Text style={styles.live}>● Live visitors</Text> : null}
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.lg, gap: spacing.sm },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  errorText: { color: colors.textMuted, textAlign: "center", marginBottom: spacing.md },
  retryButton: { backgroundColor: colors.pink, borderRadius: radius.pill, paddingVertical: 12, paddingHorizontal: spacing.lg },
  retryText: { color: "#fff", fontWeight: "700" },
  header: { marginBottom: spacing.sm },
  headerBar: { flexDirection: "row", justifyContent: "space-between", marginBottom: spacing.md },
  signOut: { color: colors.textMuted, fontSize: 14 },
  eyebrow: { color: colors.pink, fontSize: 12, fontWeight: "700", letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 },
  title: { color: colors.text, fontSize: 26, fontWeight: "700" },
  subtitle: { color: colors.textMuted, fontSize: 14, marginTop: 4, marginBottom: spacing.md },
  search: {
    backgroundColor: colors.inputBackground,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.pill,
    color: colors.text,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    fontSize: 15,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  rowPressed: { borderColor: colors.pink },
  logoBox: {
    width: 56,
    height: 56,
    borderRadius: radius.sm,
    backgroundColor: "rgba(255,255,255,0.04)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logo: { width: 48, height: 48 },
  initial: { color: colors.pink, fontSize: 22, fontWeight: "700" },
  name: { color: colors.text, fontSize: 16, fontWeight: "600" },
  live: { color: "#4ade80", fontSize: 12, marginTop: 2 },
  chevron: { color: colors.textFaint, fontSize: 26, paddingHorizontal: spacing.xs },
});
