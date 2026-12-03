import { ApiError, handle, json } from "@/lib/http";
import { check, requireUser } from "@/lib/supabase";

// DELETE /api/receivables/:id — drops the reminder row. No balance change:
// money already received (settle) stays in transactions and the balance.
export const DELETE = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { supabase } = await requireUser(req);
  const { id } = await ctx.params;
  const rows = check(await supabase.from("receivables").delete().eq("id", id).select("id")) as unknown[];
  if (!rows.length) throw new ApiError(404, "receivable not found");
  return json({ ok: true });
});
