import { requireOptionalNativeModule } from "expo-modules-core";

export type InstalledApp = { packageName: string; label: string; icon: string };

interface InstalledAppsNative {
  getApps(): Promise<InstalledApp[]>;
}

// Optional so Expo Go / web / an old APK without the module keep working.
const Native = requireOptionalNativeModule<InstalledAppsNative>("InstalledApps");

/** All apps with a launcher activity (label + 64px base64 PNG icon), or [] when unavailable. */
export async function getInstalledApps(): Promise<InstalledApp[]> {
  if (!Native) return [];
  try {
    return await Native.getApps();
  } catch {
    return [];
  }
}
