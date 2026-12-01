import { receivableOut } from "@/lib/data";
import { handle, json, readJson } from "@/lib/http";
import { toSen } from "@/lib/money";
import { settleReceivable } from "@/lib/ops";
import { requireUser } from "@/lib/supabase";

// POST /api/receivables/:id/settle {amount?} — money actually received. Omit amount for the full outstanding amount.
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { supabase } = await requireUser(req);
  const { id } = await ctx.params;
  const body = await readJson(req).catch(() => ({}) as Record<string, unknown>);
  const amount = body.amount == null ? undefined : toSen(body.amount, "amount");
  const row = await settleReceivable(supabase, id, amount);
  return json({ receivable: receivableOut(row) });
});
