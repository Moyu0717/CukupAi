import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo-modules-core";
import { Platform } from "react-native";
import { api } from "./supabase";

// Reads bank / e-wallet notifications through CukupAI's own Android listener
// (modules/installed-apps: CukupNotificationListener). The native side saves ONLY the
// apps the user picked to an on-device queue; this file sends that queue to
// /api/ingest/notification. Everything else (chats, OTP apps, games) never leaves the phone.
// The queue survives the app being closed, so nothing is lost when Android blocks background work.

// Default read list; the user edits it in Settings > Notifications > Apps to read.
// Keep DEFAULT_FINANCE_APPS in sync with FINANCE_APPS in src/lib/notify.ts and NotifStore.kt.
export const DEFAULT_FINANCE_APPS = [
  "my.com.tngdigital.ewallet", "com.maybank2u.life", "com.maybank2u.m2umobile", "com.cimb.cimbocto", "com.cimbmalaysia",
  "com.grabtaxi.passenger", "com.shopee.my", "com.shopeepay.my", "com.rhbgroup.rhbmobilebanking", "com.hongleongbank.hlbmobile",
  "com.pbebank.mpay", "com.bankislam.go", "my.com.bsn.mybsn", "com.boost.wallet", "com.bigpay",
];

const FINANCE_KEYWORDS = ["gxbank", "gx bank", "aeonbank", "boostbank", "bank", "ewallet", "e-wallet", "wallet", "pay"];

/** Finance app by keyword: true when pkg or label contains any finance keyword (case-insensitive). */
export function looksLikeFinanceApp(pkg: string, label = ""): boolean {
  const hay = `${pkg} ${label}`.toLowerCase();
  return FINANCE_KEYWORDS.some((k) => hay.includes(k));
}

interface QueuedNotification { package: string; title: string; text: string; posted_at: number }
export interface RecentEntry { app: string; at: number; result: string }

interface NotifNative {
  setReadApps(apps: string[], edited: boolean): void;
  drainQueue(): QueuedNotification[];
  requeue(json: string): void;
  getRecent(): RecentEntry[];
  addRecent(app: string, result: string): void;
  isListenerEnabled(): boolean;
  openListenerSettings(): void;
  rebindListener(): void;
  addListener?(event: string, cb: () => void): { remove(): void };
}

// Optional so Expo Go / web / an old APK without the module keep working.
const Native = Platform.OS === "android" ? requireOptionalNativeModule<NotifNative>("InstalledApps") : null;
const hasListener = () => !!Native && typeof Native.drainQueue === "function";

const APPS_KEY = "notif:apps";
const APPS_EDITED_KEY = "notif:apps-edited"; // set once the user saves their own whitelist

/** The packages this phone sends to the backend. */
export async function getReadApps(): Promise<string[]> {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(APPS_KEY)) ?? "null");
    if (Array.isArray(v)) return v.filter((x): x is string => typeof x === "string");
  } catch {
    // broken store: fall back to the defaults
  }
  return [...DEFAULT_FINANCE_APPS];
}

/** Saves the read set here and in the native listener (which filters before anything is stored). */
export async function setReadApps(pkgs: string[]) {
  await AsyncStorage.setItem(APPS_KEY, JSON.stringify(pkgs));
  await AsyncStorage.setItem(APPS_EDITED_KEY, "1");
  if (hasListener()) Native!.setReadApps(pkgs, true);
}

/** Pushes the saved list to the native listener (it keeps its own copy for when the app is closed). */
async function syncReadApps() {
  if (!hasListener()) return;
  const edited = (await AsyncStorage.getItem(APPS_EDITED_KEY)) === "1";
  Native!.setReadApps(await getReadApps(), edited);
}

let flushing = false;

/** Sends every queued bank notification to the backend; puts back whatever could not be sent. */
export async function flushNotifications() {
  if (!hasListener() || flushing) return;
  flushing = true;
  try {
    const items = Native!.drainQueue();
    for (let i = 0; i < items.length; i++) {
      const n = items[i];
      try {
        const r = await api.ingestNotification({ package: n.package, title: n.title, text: n.text, posted_at: n.posted_at || Date.now() });
        Native!.addRecent(n.package, `sent: ${r.status}`);
      } catch (e) {
        // signed out or offline: keep it for the next try
        Native!.addRecent(n.package, `failed: ${(e as Error)?.message?.slice(0, 80) ?? "unknown error"}`);
        Native!.requeue(JSON.stringify(items.slice(i)));
        break;
      }
    }
  } finally {
    flushing = false;
  }
}

/** Last 8 picked-app notifications the listener saw and what happened to them, newest last. */
export async function recentNotifications(): Promise<RecentEntry[]> {
  if (!hasListener()) return [];
  try {
    return Native!.getRecent();
  } catch {
    return [];
  }
}

/** Called once from index.ts: sync the list, reconnect the listener, flush now and on every new item. */
export function registerNotificationListener() {
  if (!hasListener()) return;
  void syncReadApps().catch(() => undefined);
  try {
    Native!.rebindListener();
  } catch {
    // older Android: nothing to do
  }
  Native!.addListener?.("onNotificationQueued", () => void flushNotifications());
  void flushNotifications();
}

export async function listenerStatus(): Promise<"unknown" | "authorized" | "denied"> {
  if (!hasListener()) return "unknown";
  try {
    return Native!.isListenerEnabled() ? "authorized" : "denied";
  } catch {
    return "unknown";
  }
}

/** Opens Android's "Notification access" settings page. */
export function openListenerSettings() {
  if (hasListener()) Native!.openListenerSettings();
}
