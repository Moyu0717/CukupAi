import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { Text, type ColorValue } from "react-native";
import { Loading } from "@/components/ui";
import { configured } from "@/lib/supabase";
import { useSession } from "@/lib/session";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";

const icon = (glyph: string) => ({ color }: { color: ColorValue }) => <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;

export default function TabsLayout() {
  const { session, ready, needsOnboarding } = useSession();
  const tr = useT();
  if (!configured) return <Loading label="Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in mobile/.env" />;
  if (!ready) return <Loading />;
  if (!session) return <Redirect href="/signin" />;
  if (needsOnboarding) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.forest,
        tabBarInactiveTintColor: C.inkSoft,
        tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line },
      }}
    >
      <Tabs.Screen name="index" options={{ title: tr.home, tabBarIcon: icon("⌂") }} />
      <Tabs.Screen name="planner" options={{ title: tr.planner, tabBarIcon: icon("▦") }} />
      <Tabs.Screen name="milo" options={{ title: tr.milo, tabBarIcon: icon("●") }} />
      <Tabs.Screen name="what-if" options={{ title: tr.whatIf, tabBarIcon: icon("⇄") }} />
      <Tabs.Screen name="records" options={{ title: tr.records, tabBarIcon: icon("≡") }} />
    </Tabs>
  );
}
