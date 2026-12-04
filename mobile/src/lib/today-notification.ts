import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { TodayBudget } from "./cukup-api";
import { getSetting } from "./settings";

// The ongoing "RMxx left for today" notification. Android shows ongoing notifications on the
// lock screen too, which is how CukupAI gets onto the lock screen.
const ID = "cukup-today";
const CHANNEL = "today";

export async function setupNotifications(malay = false) {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: malay ? "Bajet hari ini" : "Today's budget",
    importance: Notifications.AndroidImportance.LOW, // no sound, no pop-up
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    showBadge: false,
  });
}

export async function updateTodayNotification(t: TodayBudget | undefined) {
  if (!t || Platform.OS !== "android") return;
  if (!(await getSetting("ongoingNotification"))) return clearTodayNotification();
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  const spent = t.allowance > 0 ? Math.min(1, Math.max(0, t.spent / t.allowance)) : t.left < 0 ? 1 : t.left <= 0 ? 1 : 0;
  const bar = "▰".repeat(Math.round(spent * 12)) + "▱".repeat(12 - Math.round(spent * 12));
  await Notifications.scheduleNotificationAsync({
    identifier: ID, // same id replaces the previous one
    content: {
      title: `RM${t.left.toFixed(2)} / RM${t.allowance.toFixed(2)}`,
      body: `${bar}  ${t.days_to_income}d`,
      sticky: true,
      autoDismiss: false,
      data: { url: "/" },
    },
    trigger: { channelId: CHANNEL },
  });
}

export async function clearTodayNotification() {
  await Notifications.dismissNotificationAsync(ID).catch(() => undefined);
}
