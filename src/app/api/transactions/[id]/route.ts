import { handle, json } from "@/lib/http";
import { deleteTransaction } from "@/lib/ops";
import { requireUser } from "@/lib/supabase";

// DELETE /api/transactions/:id — removes it and puts the balance back.
export const DELETE = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { supabase } = await requireUser(req);
  const { id } = await ctx.params;
  await deleteTransaction(supabase, id);
  return json({ ok: true });
});
