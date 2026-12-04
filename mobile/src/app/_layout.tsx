import * as Notifications from "expo-notifications";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { BuddyProvider } from "@/lib/buddy";
import { SessionProvider } from "@/lib/session";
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
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.cream } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="signin" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="settings" options={{ headerShown: true, title: "Settings", headerStyle: { backgroundColor: C.cream } }} />
          <Stack.Screen name="notif-apps" options={{ headerShown: true, title: "Apps to read", headerStyle: { backgroundColor: C.cream } }} />
        </Stack>
      </View>
      </BuddyProvider>
    </SessionProvider>
  );
}
