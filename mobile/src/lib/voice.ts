import { supabase } from "./supabase";

// React Native's FormData takes {uri, name, type} instead of a Blob, so the shared client's
// transcribe() (Blob-based, for the web) isn't used here.
export async function transcribeFile(uri: string): Promise<string> {
  const token = (await supabase.auth.getSession()).data.session?.access_token;
  const form = new FormData();
  form.append("audio", { uri, name: "speech.m4a", type: "audio/m4a" } as unknown as Blob);
  const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL ?? "https://cukup-ai.vercel.app"}/api/transcribe`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? `Speech to text failed (${res.status})`);
  return String(data?.text ?? "");
}
