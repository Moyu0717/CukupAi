import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AppState } from "./cukup-api";

// Shape the home-screen widget renders: today's budget plus the lifeline's
// lowest point before the next allowance.
export interface WidgetData {
  date: string;
  left: number;
  allowance: number;
  spent: number;
  status: "ok" | "tight" | "over";
  daysToIncome: number | null;
  now: number;
  low: number;
  lowDate: string | null;
  shortfallDate: string | null;
  ms: boolean;
  lang: "en" | "ms" | "zh";
}

// Last known widget data, so the widget can draw something when it is offline.
// The stored entry is scoped to one signed-in user and one calendar day:
// a stale or foreign-user entry must never be shown as today's number.
const KEY = "cukup.today";
const userKey = (userId: string) => `${KEY}.${userId}`;

// Malaysia time as YYYY-MM-DD (UTC+8, no DST).
export function todayMY(): string {
  return new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
}

export function widgetDataFrom(s: AppState): WidgetData {
  const low = s.lifeline.min_balance;
  const lowDay = s.lifeline.days.find((d) => d.balance === low);
  return {
    date: s.today_budget.date,
    left: s.today_budget.left,
    allowance: s.today_budget.allowance,
    spent: s.today_budget.spent,
    status: s.today_budget.status,
    daysToIncome: s.today_budget.days_to_income ?? null,
    now: s.lifeline.days[0]?.balance ?? s.profile.balance,
    low,
    lowDate: lowDay?.date ?? null,
    shortfallDate: s.lifeline.shortfall_date,
    ms: s.profile.language === "ms",
    lang: s.profile.language === "ms" ? "ms" : s.profile.language === "zh" ? "zh" : "en",
  };
}

export async function saveToday(d: WidgetData, userId: string) {
  await AsyncStorage.setItem(userKey(userId), JSON.stringify(d)).catch(() => undefined);
}

// Returns null when the cached entry is from another day or another user.
export async function loadToday(userId: string): Promise<WidgetData | null> {
  try {
    const raw = await AsyncStorage.getItem(userKey(userId));
    if (!raw) return null;
    const d = JSON.parse(raw) as WidgetData;
    return d.date === todayMY() ? d : null;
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
