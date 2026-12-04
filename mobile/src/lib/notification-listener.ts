import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppRegistry, NativeModules, Platform } from "react-native";
import { api } from "./supabase";

// Reads bank / e-wallet notifications (Android NotificationListenerService via
// react-native-android-notification-listener) and sends ONLY the apps the user
// picked to /api/ingest/notification. Everything else (chats, OTP apps, games)
// never leaves the phone.

// Default read list; the user edits it in Settings > Notifications > Apps to read.
// Keep DEFAULT_FINANCE_APPS in sync with FINANCE_APPS in src/lib/notify.ts (backend).
export const DEFAULT_FINANCE_APPS = [
  "my.com.tngdigital.ewallet", "com.maybank2u.life", "com.maybank2u.m2umobile", "com.cimb.cimbocto", "com.cimbmalaysia",
  "com.grabtaxi.passenger", "com.shopee.my", "com.shopeepay.my", "com.rhbgroup.rhbmobilebanking", "com.hongleongbank.hlbmobile",
  "com.pbebank.mpay", "com.bankislam.go", "my.com.bsn.mybsn", "com.boost.wallet", "com.bigpay",
];

// Apps not in the fixed list are still finance apps when their package/label looks like a bank
// or wallet (GX Bank, AEON, Boost Bank...). Case-insensitive substring match.
const FINANCE_KEYWORDS = ["gxbank", "gx bank", "aeonbank", "boostbank", "bank", "ewallet", "e-wallet", "wallet", "pay"];

/** Finance app by keyword: true when pkg or label contains any finance keyword (case-insensitive). */
export function looksLikeFinanceApp(pkg: string, label = ""): boolean {
  const hay = `${pkg} ${label}`.toLowerCase();
  return FINANCE_KEYWORDS.some((k) => hay.includes(k));
}

const APPS_KEY = "notif:apps";
const APPS_EDITED_KEY = "notif:apps-edited"; // set once the user saves their own whitelist
let readApps: Set<string> = new Set(DEFAULT_FINANCE_APPS);
let readAppsAt = 0; // when the cache was last refreshed from storage
let listEdited = false; // false = never touched in Settings, so the keyword fallback still applies

async function refreshReadApps() {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(APPS_KEY)) ?? "null");
    if (Array.isArray(v)) readApps = new Set(v.filter((x) => typeof x === "string"));
    listEdited = (await AsyncStorage.getItem(APPS_EDITED_KEY)) === "1";
  } catch {
    // fall back to whatever we had: a broken store must not stop notifications
  }
  readAppsAt = Date.now();
}

/** Whether this notification app should be sent to the backend: picked by the user,
 *  in the default list, or — while the list has never been edited — keyword-matched
 *  (so GX Bank and friends work without a Settings visit). */
export function isReadApp(pkg: string): boolean {
  return readApps.has(pkg) || (!listEdited && looksLikeFinanceApp(pkg));
}

/** The packages this phone sends to the backend (first call loads it from storage). */
export async function getReadApps(): Promise<string[]> {
  if (Date.now() - readAppsAt > 30_000) await refreshReadApps();
  return [...readApps];
}

/** Saves the read set; the notification path picks it up on its next refresh. */
export async function setReadApps(pkgs: string[]) {
  readApps = new Set(pkgs);
  readAppsAt = Date.now();
  listEdited = true; // user's own choice: the keyword fallback no longer applies
  await AsyncStorage.setItem(APPS_KEY, JSON.stringify(pkgs));
  await AsyncStorage.setItem(APPS_EDITED_KEY, "1");
}

const HEADLESS = "RNAndroidNotificationListenerHeadlessJs";
const Native = NativeModules.RNAndroidNotificationListener as
  | { getPermissionStatus(): Promise<"unknown" | "authorized" | "denied">; requestPermission(): void }
  | undefined;

interface RawNotification { app?: string; title?: string; titleBig?: string; text?: string; bigText?: string; time?: string }

// On-device diagnostic log (never stores notification text, only package + outcome),
// shown in Settings > Notifications so "bank alerts never arrive" can be debugged without adb.
const RECENT_KEY = "notif:recent";
const RECENT_MAX = 8;
export interface RecentEntry { app: string; at: number; result: string }

const RM_AMOUNT = /RM\s?\d/i;

async function logRecent(app: string, result: string) {
  try {
    const prev: RecentEntry[] = JSON.parse((await AsyncStorage.getItem(RECENT_KEY)) ?? "[]");
    const entry = { app, at: Date.now(), result };
    await AsyncStorage.setItem(RECENT_KEY, JSON.stringify([...prev, entry].slice(-RECENT_MAX)));
  } catch {
    // diagnostics must never break the real path
  }
}

/** Last 8 finance/amount notifications the listener saw, newest last. Empty until the listener runs. */
export async function recentNotifications(): Promise<RecentEntry[]> {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(RECENT_KEY)) ?? "[]");
    return Array.isArray(v) ? (v as RecentEntry[]) : [];
  } catch {
    return [];
  }
}

let headlessStarted = false; // set by the first onNotification after this JS loads

async function onNotification({ notification }: { notification?: string }) {
  if (!notification) return;
  let n: RawNotification;
  try {
    n = JSON.parse(notification) as RawNotification;
  } catch {
    return;
  }
  if (!headlessStarted) {
    headlessStarted = true;
    void logRecent("listener", "started");
  }
  const body = `${n.title ?? ""} ${n.titleBig ?? ""} ${n.text ?? ""} ${n.bigText ?? ""}`;
  if (!n.app) return;
  if (Date.now() - readAppsAt > 30_000) await refreshReadApps();
  if (!isReadApp(n.app)) {
    if (!RM_AMOUNT.test(body)) return; // not a finance app and no amount: ignore silently
    void logRecent(n.app, "not in list");
    return; // has an RM amount but the user didn't pick this app: never send it
  }
  const time = Number(n.time);
  try {
    const r = await api.ingestNotification({
      package: n.app,
      title: n.titleBig || n.title || "",
      text: n.bigText || n.text || "",
      posted_at: Number.isFinite(time) && time > 0 ? time : Date.now(),
    });
    void logRecent(n.app, `sent: ${r.status}`);
  } catch (e) {
    // signed out or offline: drop it, the user can still log by hand — but keep a trace
    void logRecent(n.app, `failed: ${(e as Error)?.message?.slice(0, 80) ?? "unknown error"}`);
  }
}

export function registerNotificationListener() {
  if (Platform.OS === "android") AppRegistry.registerHeadlessTask(HEADLESS, () => onNotification);
}

export async function listenerStatus(): Promise<"unknown" | "authorized" | "denied"> {
  if (Platform.OS !== "android" || !Native) return "unknown";
  return Native.getPermissionStatus().catch(() => "unknown" as const);
}

/** Opens Android's "Notification access" settings page. */
export function openListenerSettings() {
  Native?.requestPermission();
}
