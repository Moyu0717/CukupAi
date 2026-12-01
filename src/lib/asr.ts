// Speech to text. Tries ILMU ASR, then Groq Whisper. Both use the OpenAI-style
// /audio/transcriptions endpoint. ILMU accepts webm/ogg/wav/mp3/m4a and bills per second
// of audio to the pay-as-you-go balance (docs.ilmu.ai/docs/api/speech-to-text).

interface AsrTarget { name: string; url: string; key: string; model: string }

function targets(): AsrTarget[] {
  const list: AsrTarget[] = [];
  if (process.env.ILMU_API_KEY) {
    const base = (process.env.ILMU_BASE_URL || "https://api.ilmu.ai/v1").replace(/\/$/, "");
    list.push({
      name: "ilmu",
      url: `${base}/audio/transcriptions`,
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
      form.append("response_format", "json");
      const res = await fetch(t.url, {
        method: "POST",
        headers: { Authorization: `Bearer ${t.key}` },
        body: form,
        signal: AbortSignal.timeout(50_000),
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
