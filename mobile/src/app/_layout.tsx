import * as Notifications from "expo-notifications";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { BuddyProvider } from "@/lib/buddy";
import { useT } from "@/lib/i18n";
import { SessionProvider, useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { setupNotifications } from "@/lib/today-notification";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export default function RootLayout() {
  useEffect(() => {
    void setupNotifications();
  }, []);
  return (
    <SessionProvider>
      <BuddyProvider>
      <StatusBar style="dark" />
      <NotifLang />
      <RootStack />
      </BuddyProvider>
    </SessionProvider>
  );
}

// The notification channel is created once at launch; re-run it whenever the
// profile language changes so the channel name follows.
function NotifLang() {
  const { state } = useSession();
  const lang = state?.profile.language ?? null;
  useEffect(() => {
    void setupNotifications(lang);
  }, [lang]);
  return null;
}

// Inside SessionProvider so the header titles follow the profile language.
function RootStack() {
  const tr = useT();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.cream } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="signin" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="settings" options={{ headerShown: true, title: tr.settingsTitle, headerStyle: { backgroundColor: C.cream } }} />
        <Stack.Screen name="notif-apps" options={{ headerShown: true, title: tr.readApps, headerStyle: { backgroundColor: C.cream } }} />
      </Stack>
    </View>
  );
}
