import { requestWidgetUpdate, type WidgetTaskHandlerProps } from "react-native-android-widget";
import { Platform } from "react-native";
import type { AppState } from "@/lib/cukup-api";
import { api, supabase } from "@/lib/supabase";
import { loadToday, saveToday, widgetDataFrom, type WidgetData } from "@/lib/today-cache";
import { LifelineBarWidget } from "./TodayWidget";

export const WIDGET = "TodayBudget";

async function fetchToday(): Promise<WidgetData | null> {
  const userId = (await supabase.auth.getSession()).data.session?.user?.id ?? null;
  try {
    const d = widgetDataFrom(await api.state());
    if (userId) await saveToday(d, userId);
    return d;
  } catch {
    // offline: only the same user's entry from *today* is acceptable
    return userId ? loadToday(userId) : null;
  }
}

// Called by Android when a widget is added, on its update period, or tapped.
export async function widgetTaskHandler({ widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === "WIDGET_DELETED" || widgetAction === "WIDGET_CLICK") return;
  renderWidget(<LifelineBarWidget d={await fetchToday()} />);
}

// Called from the app when it already has fresh numbers.
export async function refreshWidget(s?: AppState, userId?: string | null) {
  if (Platform.OS !== "android") return;
  if (s && userId) await saveToday(widgetDataFrom(s), userId);
  const latest = s && userId ? widgetDataFrom(s) : userId ? await loadToday(userId) : null;
  await requestWidgetUpdate({ widgetName: WIDGET, renderWidget: () => <LifelineBarWidget d={latest} /> }).catch(() => undefined);
}

export { fetchToday };
