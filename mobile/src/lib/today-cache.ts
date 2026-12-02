import AsyncStorage from "@react-native-async-storage/async-storage";
import type { TodayBudget } from "./cukup-api";

// Last known budget, so the widget can draw something when it is offline.
// The stored entry is scoped to one signed-in user and one calendar day:
// a stale or foreign-user entry must never be shown as today's number.
const KEY = "cukup.today";
const userKey = (userId: string) => `${KEY}.${userId}`;

// Malaysia time as YYYY-MM-DD (UTC+8, no DST).
export function todayMY(): string {
  return new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
}

export async function saveToday(t: TodayBudget, userId: string) {
  await AsyncStorage.setItem(userKey(userId), JSON.stringify(t)).catch(() => undefined);
}

// Returns null when the cached entry is from another day or another user.
export async function loadToday(userId: string): Promise<TodayBudget | null> {
  try {
    const raw = await AsyncStorage.getItem(userKey(userId));
    if (!raw) return null;
    const t = JSON.parse(raw) as TodayBudget;
    return t.date === todayMY() ? t : null;
  } catch {
    return null;
  }
}

// Called on sign-out: clears the current user's cached entry so a signed-out
// phone never shows the previous user's numbers on the home-screen widget.
export async function clearToday(userId: string) {
  await AsyncStorage.removeItem(userKey(userId)).catch(() => undefined);
}

// The cache was un-keyed before per-user keys existed; drop the old entry once.
let legacyChecked = false;
export async function removeLegacyKey() {
  if (legacyChecked) return;
  legacyChecked = true;
  await AsyncStorage.removeItem(KEY).catch(() => undefined);
}
