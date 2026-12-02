import { requestWidgetUpdate, type WidgetTaskHandlerProps } from "react-native-android-widget";
import { Platform } from "react-native";
import type { TodayBudget } from "@/lib/cukup-api";
import { api } from "@/lib/supabase";
import { loadToday, saveToday } from "@/lib/today-cache";
import { TodayWidget } from "./TodayWidget";

export const WIDGET = "TodayBudget";

async function fetchToday(): Promise<TodayBudget | null> {
  try {
    const t = await api.today();
    await saveToday(t);
    return t;
  } catch {
    return loadToday(); // signed out or offline: show the last value
  }
}

// Called by Android when a widget is added, on its update period, or tapped.
export async function widgetTaskHandler({ widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === "WIDGET_DELETED" || widgetAction === "WIDGET_CLICK") return;
  renderWidget(<TodayWidget t={await fetchToday()} />);
}

// Called from the app when it already has fresh numbers.
export async function refreshWidget(t?: TodayBudget) {
  if (Platform.OS !== "android") return;
  if (t) await saveToday(t);
  const latest = t ?? (await loadToday());
  await requestWidgetUpdate({ widgetName: WIDGET, renderWidget: () => <TodayWidget t={latest} /> }).catch(() => undefined);
}

export { fetchToday };
