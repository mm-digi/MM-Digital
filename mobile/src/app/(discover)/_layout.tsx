import { Tabs } from "expo-router/js-tabs";
import { colors } from "@/lib/theme";
import TabIcon, { type TabIconName } from "@/components/TabIcon";

// The "Discover more" side of the app: a tab bar along the bottom to move
// between the overview, our work, the blog, about us and pricing.
const TABS: { name: string; title: string; icon: TabIconName }[] = [
  { name: "explore", title: "Explore", icon: "explore" },
  { name: "work", title: "Our work", icon: "work" },
  { name: "blogs", title: "Blog", icon: "blogs" },
  { name: "about", title: "About us", icon: "about" },
  { name: "pricing", title: "Pricing", icon: "pricing" },
];

export default function DiscoverLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.pink,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.cardBorder },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color }) => <TabIcon name={tab.icon} color={color} />,
          }}
        />
      ))}
    </Tabs>
  );
}
