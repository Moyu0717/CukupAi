import { requestWidgetUpdate, type WidgetTaskHandlerProps } from "react-native-android-widget";
import { Platform } from "react-native";
import type { TodayBudget } from "@/lib/cukup-api";
import { api, supabase } from "@/lib/supabase";
import { loadToday, saveToday } from "@/lib/today-cache";
import { TodayWidget } from "./TodayWidget";

export const WIDGET = "TodayBudget";

async function fetchToday(): Promise<TodayBudget | null> {
  const userId = (await supabase.auth.getSession()).data.session?.user?.id ?? null;
  try {
    const t = await api.today();
    if (userId) await saveToday(t, userId);
    return t;
  } catch {
    // offline: only the same user's entry from *today* is acceptable
    return userId ? loadToday(userId) : null;
  }
}

// Called by Android when a widget is added, on its update period, or tapped.
export async function widgetTaskHandler({ widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === "WIDGET_DELETED" || widgetAction === "WIDGET_CLICK") return;
  renderWidget(<TodayWidget t={await fetchToday()} />);
}

// Called from the app when it already has fresh numbers.
export async function refreshWidget(t?: TodayBudget, userId?: string | null) {
  if (Platform.OS !== "android") return;
  if (t && userId) await saveToday(t, userId);
  const latest = t ?? (userId ? await loadToday(userId) : null);
  await requestWidgetUpdate({ widgetName: WIDGET, renderWidget: () => <TodayWidget t={latest} /> }).catch(() => undefined);
}

export { fetchToday };
