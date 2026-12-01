import { eventOut, type EventRow } from "@/lib/data";
import { ApiError, handle, json, readJson } from "@/lib/http";
import { check, requireUser } from "@/lib/supabase";
import { eventPatch } from "@/lib/validate";

// PATCH /api/events/:id {name?, date?, budget?, status?}
// Cancelling releases only the unpaid part; money already spent stays in transactions.
export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { supabase } = await requireUser(req);
  const { id } = await ctx.params;
  const rows = check(await supabase.from("events").update(eventPatch(await readJson(req))).eq("id", id).select()) as EventRow[];
  if (!rows[0]) throw new ApiError(404, "event not found");
  return json({ event: eventOut(rows[0]) });
});
