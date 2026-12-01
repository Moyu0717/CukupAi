import { transcribe } from "@/lib/asr";
import { ApiError, handle, json } from "@/lib/http";
import { allow } from "@/lib/ratelimit";
import { requireUser } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BYTES = 5 * 1024 * 1024;

// POST /api/transcribe — multipart form with field "audio" (webm/ogg/wav/mp3/m4a, max 5MB) -> {text}
// If this returns 503, the frontend should fall back to the browser's Web Speech API.
export const POST = handle(async (req: Request) => {
  const { userId } = await requireUser(req);
  if (!allow(`asr:${userId}`, 20, 60_000)) throw new ApiError(429, "Too many recordings, wait a moment", { code: "rate_limited" });
  const form = await req.formData().catch(() => null);
  const audio = form?.get("audio");
  if (!(audio instanceof Blob)) throw new ApiError(400, 'Send the recording as multipart field "audio"');
  if (audio.size === 0) throw new ApiError(400, "Recording is empty");
  if (audio.size > MAX_BYTES) throw new ApiError(413, "Recording is too long");
  const filename = audio instanceof File && audio.name ? audio.name : "speech.webm";
  try {
    return json(await transcribe(audio, filename));
  } catch {
    throw new ApiError(503, "Speech to text is unavailable", { code: "asr_unavailable" });
  }
});
