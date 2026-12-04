import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";
import { fetchToday, refreshWidget } from "@/widget/handler";
import { updateTodayNotification } from "./today-notification";
import { api } from "./supabase";
import { flushNotifications } from "./notification-listener";

// Keeps the ongoing notification and the widget fresh while the app is closed (at most every ~30 min;
// Android decides the exact time).
const TASK = "cukup-refresh-today";

TaskManager.defineTask(TASK, async () => {
  try {
    await flushNotifications().catch(() => undefined);
    const d = await fetchToday();
    if (d) {
      // the notification reads fields the widget data doesn't carry; fetch them separately
      try {
        await updateTodayNotification(await api.today());
      } catch {
        // offline: leave the notification as it is
      }
      await refreshWidget();
    }
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerBackgroundRefresh() {
  if (Platform.OS !== "android") return;
  const status = await BackgroundTask.getStatusAsync();
  if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
  if (await TaskManager.isTaskRegisteredAsync(TASK)) return;
  await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 30 });
}
