import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import Dashboard from "@/components/Dashboard";

// A client's dashboard opened from the staff client list.
export default function ClientDashboardScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { token, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !token) router.replace("/");
  }, [isLoading, token]);

  if (!token || !slug) return null;
  return (
    <Dashboard
      slug={slug}
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/dashboard"))}
    />
  );
}
