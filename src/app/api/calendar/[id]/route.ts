import { ApiError, handle, json } from "@/lib/http";
import { check, requireUser } from "@/lib/supabase";

// DELETE /api/calendar/:id
export const DELETE = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { supabase } = await requireUser(req);
  const { id } = await ctx.params;
  const rows = check(await supabase.from("calendar_periods").delete().eq("id", id).select("id")) as unknown[];
  if (!rows.length) throw new ApiError(404, "period not found");
  return json({ ok: true });
});
