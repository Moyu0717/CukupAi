import AsyncStorage from "@react-native-async-storage/async-storage";
import type { TodayBudget } from "./cukup-api";

// Last known budget, so the widget can draw something when it is offline.
const KEY = "cukup.today";
export async function saveToday(t: TodayBudget) {
  await AsyncStorage.setItem(KEY, JSON.stringify(t)).catch(() => undefined);
}
export async function loadToday(): Promise<TodayBudget | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as TodayBudget) : null;
  } catch {
    return null;
  }
}
