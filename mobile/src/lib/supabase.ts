import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { createCukupApi } from "./cukup-api";

const url = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? "").replace(/\/(rest|auth)\/v1\/?$/, "").replace(/\/+$/, "");
const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const configured = Boolean(url && anon);

export const supabase = createClient(url || "https://placeholder.supabase.co", anon || "placeholder", {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

export const api = createCukupApi({
  baseUrl: process.env.EXPO_PUBLIC_API_URL ?? "https://cukup-ai.vercel.app",
  getToken: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
});
