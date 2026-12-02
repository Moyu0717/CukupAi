import { AppRegistry, NativeModules, Platform } from "react-native";
import { api } from "./supabase";

// Reads bank / e-wallet notifications (Android NotificationListenerService via
// react-native-android-notification-listener) and sends ONLY finance-app ones to /api/ingest/notification.
// Everything else (chats, OTP apps, games) never leaves the phone.

// Keep in sync with FINANCE_APPS in src/lib/notify.ts (backend).
const FINANCE_APPS = new Set([
  "my.com.tngdigital.ewallet", "com.maybank2u.life", "com.maybank2u.m2umobile", "com.cimb.cimbocto", "com.cimbmalaysia",
  "com.grabtaxi.passenger", "com.shopee.my", "com.shopeepay.my", "com.rhbgroup.rhbmobilebanking", "com.hongleongbank.hlbmobile",
  "com.pbebank.mpay", "com.bankislam.go", "my.com.bsn.mybsn", "com.boost.wallet", "com.bigpay",
]);

const HEADLESS = "RNAndroidNotificationListenerHeadlessJs";
const Native = NativeModules.RNAndroidNotificationListener as
  | { getPermissionStatus(): Promise<"unknown" | "authorized" | "denied">; requestPermission(): void }
  | undefined;

interface RawNotification { app?: string; title?: string; titleBig?: string; text?: string; bigText?: string; time?: string }

async function onNotification({ notification }: { notification?: string }) {
  if (!notification) return;
  let n: RawNotification;
  try {
    n = JSON.parse(notification) as RawNotification;
  } catch {
    return;
  }
  if (!n.app || !FINANCE_APPS.has(n.app)) return;
  const time = Number(n.time);
  await api
    .ingestNotification({
      package: n.app,
      title: n.titleBig || n.title || "",
      text: n.bigText || n.text || "",
      posted_at: Number.isFinite(time) && time > 0 ? time : Date.now(),
    })
    .catch(() => undefined); // signed out or offline: drop it, the user can still log by hand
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
