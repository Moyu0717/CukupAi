import { requireOptionalNativeModule } from "expo-modules-core";

export type InstalledApp = { packageName: string; label: string; icon: string };

interface InstalledAppsNative {
  getApps(): Promise<InstalledApp[]>;
}

// Optional so Expo Go / web / an old APK without the module keep working.
const Native = requireOptionalNativeModule<InstalledAppsNative>("InstalledApps");

/** All launchable apps (label + 96px base64 PNG icon), or [] when the native module is missing. */
export async function getInstalledApps(): Promise<InstalledApp[]> {
  if (!Native) return [];
  try {
    return await Native.getApps();
  } catch {
    return [];
  }
}

/** True when the native InstalledApps module is really absent (Expo Go, web, old APK). */
export function hasInstalledAppsModule(): boolean {
  return Native !== undefined && Native !== null;
}
