import { handle, json, readJson } from "@/lib/http";
import { ingestNotification, readNotification } from "@/lib/ingest";
import { SAMPLE_NOTIFICATIONS } from "@/lib/notify";
import { allow } from "@/lib/ratelimit";
import { ApiError } from "@/lib/http";
import { requireUser } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// POST /api/ingest/notification {package, title, text, posted_at?}
// From the Android notification listener. Returns status: proposed | recorded | ignored | duplicate.
// {sample: 0..4} sends one of the demo notifications instead (the "simulate notification" button).
export const POST = handle(async (req: Request) => {
  const { supabase, userId } = await requireUser(req);
  if (!allow(`ingest:${userId}`, 60, 60_000)) throw new ApiError(429, "Too many notifications, slow down");
  const body = await readJson(req);
  if (typeof body.sample === "number") {
    const s = SAMPLE_NOTIFICATIONS[body.sample];
    if (!s) throw new ApiError(400, `sample must be 0-${SAMPLE_NOTIFICATIONS.length - 1}`);
    // samples are unique per press, so the demo can be repeated
    return json(await ingestNotification(supabase, { ...s, posted_at: new Date() }));
  }
  return json(await ingestNotification(supabase, readNotification(body)));
});

// GET /api/ingest/notification — the demo samples
export const GET = handle(async () => json({ samples: SAMPLE_NOTIFICATIONS }));
