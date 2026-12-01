import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { Text, type ColorValue } from "react-native";
import { Loading } from "@/components/ui";
import { configured } from "@/lib/supabase";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";

const icon = (glyph: string) => ({ color }: { color: ColorValue }) => <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;

export default function TabsLayout() {
  const { session, ready, needsOnboarding } = useSession();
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
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: icon("⌂") }} />
      <Tabs.Screen name="planner" options={{ title: "Planner", tabBarIcon: icon("▦") }} />
      <Tabs.Screen name="milo" options={{ title: "Milo", tabBarIcon: icon("●") }} />
      <Tabs.Screen name="what-if" options={{ title: "What-if", tabBarIcon: icon("⇄") }} />
      <Tabs.Screen name="records" options={{ title: "Records", tabBarIcon: icon("≡") }} />
    </Tabs>
  );
}
