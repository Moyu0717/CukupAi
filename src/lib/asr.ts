// Speech to text. Tries ILMU ASR, then Groq Whisper. Both use the OpenAI-style
// /audio/transcriptions endpoint — confirm ILMU's path and accepted formats in its docs.

interface AsrTarget { name: string; url: string; key: string; model: string }

function targets(): AsrTarget[] {
  const list: AsrTarget[] = [];
  if (process.env.ILMU_BASE_URL && process.env.ILMU_API_KEY) {
    list.push({
      name: "ilmu",
      url: `${process.env.ILMU_BASE_URL.replace(/\/$/, "")}/audio/transcriptions`,
      key: process.env.ILMU_API_KEY,
      model: process.env.ILMU_ASR_MODEL || "ilmu-asr-v4.2",
    });
  }
  if (process.env.GROQ_API_KEY) {
    list.push({
      name: "groq",
      url: "https://api.groq.com/openai/v1/audio/transcriptions",
      key: process.env.GROQ_API_KEY,
      model: process.env.GROQ_ASR_MODEL || "whisper-large-v3-turbo",
    });
  }
  return list;
}

export async function transcribe(audio: Blob, filename: string): Promise<{ text: string; provider: string }> {
  const list = targets();
  if (list.length === 0) throw new Error("No speech-to-text provider configured");
  let lastErr: unknown;
  for (const t of list) {
    try {
      const form = new FormData();
      form.append("file", audio, filename);
      form.append("model", t.model);
      const res = await fetch(t.url, {
        method: "POST",
        headers: { Authorization: `Bearer ${t.key}` },
        body: form,
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`${t.name} ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const data = await res.json();
      return { text: String(data.text ?? "").trim(), provider: t.name };
    } catch (err) {
      console.warn(`[asr] ${t.name} failed:`, err);
      lastErr = err;
    }
  }
  throw lastErr;
}
