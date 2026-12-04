import { Redirect, usePathname } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Loading } from "@/components/ui";
import { FloatingBuddy } from "@/components/FloatingBuddy";
import { TabIcon } from "@/components/TabIcon";
import { configured } from "@/lib/supabase";
import { useSession } from "@/lib/session";
import { useT } from "@/lib/i18n";
import { C, shadowLift } from "@/lib/theme";

// Active tab gets a soft green pill behind its icon; inactive tabs show the bare icon.
function TabPill({ focused, color, name }: { focused: boolean; color: string; name: Parameters<typeof TabIcon>[0]["name"] }) {
  return (
    <View
      accessibilityElementsHidden={!focused}
      style={{ width: 56, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: focused ? "rgba(168,190,151,0.25)" : "transparent" }}
    >
      <TabIcon name={name} color={focused ? C.night : color} />
    </View>
  );
}

export default function TabsLayout() {
  const { session, ready, needsOnboarding } = useSession();
  const tr = useT();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  if (!configured) return <Loading label="Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in mobile/.env" />;
  if (!ready) return <Loading />;
  if (!session) return <Redirect href="/signin" />;
  if (needsOnboarding) return <Redirect href="/onboarding" />;
  return (
    // same colour as the tab bar so nothing grey shows behind the gesture bar
    <View style={{ flex: 1, backgroundColor: C.card }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: C.night,
          tabBarInactiveTintColor: C.inkSoft,
          // extend behind the gesture bar instead of being covered by it
          tabBarStyle: { backgroundColor: C.card, borderTopWidth: 0, height: 64 + insets.bottom, paddingBottom: Math.max(insets.bottom, 6), ...shadowLift },
          tabBarLabelStyle: { fontSize: 11, fontWeight: "700" },
        }}
      >
        <Tabs.Screen name="index" options={{ title: tr.home, tabBarIcon: ({ color, focused }) => <TabPill focused={focused} color={String(color)} name="home" /> }} />
        <Tabs.Screen name="planner" options={{ title: tr.planner, tabBarIcon: ({ color, focused }) => <TabPill focused={focused} color={String(color)} name="planner" /> }} />
        <Tabs.Screen name="milo" options={{ title: tr.milo, tabBarIcon: ({ color, focused }) => <TabPill focused={focused} color={String(color)} name="home" />, tabBarButton: () => null, tabBarItemStyle: { display: "none" } }} />
        <Tabs.Screen name="what-if" options={{ title: tr.whatIf, tabBarIcon: ({ color, focused }) => <TabPill focused={focused} color={String(color)} name="whatif" /> }} />
        <Tabs.Screen name="records" options={{ title: tr.records, tabBarIcon: ({ color, focused }) => <TabPill focused={focused} color={String(color)} name="records" /> }} />
      </Tabs>
      {!pathname.endsWith("/milo") && <FloatingBuddy />}
    </View>
  );
}
