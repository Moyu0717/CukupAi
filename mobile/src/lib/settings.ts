import AsyncStorage from "@react-native-async-storage/async-storage";

// Settings that live only on this phone.
const DEFAULTS = { ongoingNotification: true, readNotifications: false };
export type SettingKey = keyof typeof DEFAULTS;

export async function getSetting(key: SettingKey): Promise<boolean> {
  const v = await AsyncStorage.getItem(`setting:${key}`).catch(() => null);
  return v == null ? DEFAULTS[key] : v === "1";
}

export async function setSetting(key: SettingKey, value: boolean) {
  await AsyncStorage.setItem(`setting:${key}`, value ? "1" : "0");
}
