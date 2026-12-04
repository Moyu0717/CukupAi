import { API_URL } from "./config";
import { DICTS } from "./i18n-dicts";
import { supabase } from "./supabase";

// React Native's FormData takes {uri, name, type} instead of a Blob, so the shared client's
// transcribe() (Blob-based, for the web) isn't used here. RN's fetch wrapper rejects those parts
// ("Unsupported FormDataPart implementation"), but XMLHttpRequest uploads them fine.
export function transcribeFile(uri: string): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    void (async () => {
      const token = (await supabase.auth.getSession()).data.session?.access_token;
      const form = new FormData();
      form.append("audio", { uri, name: "speech.m4a", type: "audio/m4a" } as unknown as Blob);
      const xhr = new XMLHttpRequest();
      xhr.timeout = 30000;
      xhr.open("POST", `${API_URL}/api/transcribe`);
      if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      xhr.onerror = () => reject(new Error(DICTS.en.sttFailed(String(xhr.status))));
      xhr.ontimeout = () => reject(new Error(DICTS.en.sttFailed("timeout")));
      xhr.onload = () => {
        const data = safeJson(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve(String(data?.text ?? ""));
        else reject(new Error(data?.error ?? DICTS.en.sttFailed(String(xhr.status))));
      };
      xhr.send(form);
    })().catch(reject);
  });
}

function safeJson(text: string): { text?: string; error?: string } | null {
  try {
    const v: unknown = JSON.parse(text);
    return typeof v === "object" && v !== null ? (v as { text?: string; error?: string }) : null;
  } catch {
    return null;
  }
}
