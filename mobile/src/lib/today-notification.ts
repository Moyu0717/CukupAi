import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { TodayBudget } from "./cukup-api";
import { DICTS, langOf } from "./i18n-dicts";
import { getSetting } from "./settings";

// The ongoing "RMxx left for today" notification. Android shows ongoing notifications on the
// lock screen too, which is how CukupAI gets onto the lock screen.
const ID = "cukup-today";
const CHANNEL = "today";

export async function setupNotifications(lang?: string | null) {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: DICTS[langOf(lang)].wChannelName,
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
  // The bar shows what is LEFT, not what was spent: a full bar = full allowance still available.
  const fill = t.allowance > 0 ? Math.min(1, Math.max(0, t.left / t.allowance)) : 0;
  const filled = Math.round(fill * 12);
  const bar = "▰".repeat(filled) + "▱".repeat(12 - filled);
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
