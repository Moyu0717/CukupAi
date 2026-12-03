import { Redirect, usePathname } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { View } from "react-native";
import { Loading } from "@/components/ui";
import { FloatingBuddy } from "@/components/FloatingBuddy";
import { TabIcon } from "@/components/TabIcon";
import { configured } from "@/lib/supabase";
import { useSession } from "@/lib/session";
import { useT } from "@/lib/i18n";
import { C, shadowLift } from "@/lib/theme";

export default function TabsLayout() {
  const { session, ready, needsOnboarding } = useSession();
  const tr = useT();
  const pathname = usePathname();
  if (!configured) return <Loading label="Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in mobile/.env" />;
  if (!ready) return <Loading />;
  if (!session) return <Redirect href="/signin" />;
  if (needsOnboarding) return <Redirect href="/onboarding" />;
  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: C.night,
          tabBarInactiveTintColor: C.inkSoft,
          tabBarStyle: { backgroundColor: C.card, borderTopWidth: 0, height: 64, ...shadowLift },
          tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        }}
      >
        <Tabs.Screen name="index" options={{ title: tr.home, tabBarIcon: ({ color }) => <TabIcon name="home" color={String(color)} /> }} />
        <Tabs.Screen name="planner" options={{ title: tr.planner, tabBarIcon: ({ color }) => <TabIcon name="planner" color={String(color)} /> }} />
        <Tabs.Screen name="milo" options={{ title: tr.milo, tabBarIcon: ({ color }) => <TabIcon name="home" color={String(color)} />, tabBarButton: () => null, tabBarItemStyle: { display: "none" } }} />
        <Tabs.Screen name="what-if" options={{ title: tr.whatIf, tabBarIcon: ({ color }) => <TabIcon name="whatif" color={String(color)} /> }} />
        <Tabs.Screen name="records" options={{ title: tr.records, tabBarIcon: ({ color }) => <TabIcon name="records" color={String(color)} /> }} />
      </Tabs>
      {!pathname.endsWith("/milo") && <FloatingBuddy />}
    </View>
  );
}
