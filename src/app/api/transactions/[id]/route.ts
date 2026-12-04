import { transactionOut } from "@/lib/data";
import { handle, json, readJson } from "@/lib/http";
import { deleteTransaction, updateTransaction } from "@/lib/ops";
import { requireUser } from "@/lib/supabase";
import { transactionPatch } from "@/lib/validate";

// PATCH /api/transactions/:id {amount?, category?, note?, occurred_on?, type?, event_id?} —
// 008's update_transaction RPC reverses the old row's effect on the balance and
// the event's paid amount, then applies the new values, atomically; note/event_id
// sent as null or "" clear them (p_clear_note / p_clear_event).
export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { supabase } = await requireUser(req);
  const { id } = await ctx.params;
  const row = await updateTransaction(supabase, id, transactionPatch(await readJson(req)));
  return json({ transaction: transactionOut(row) });
});

// DELETE /api/transactions/:id — removes it and puts the balance back.
export const DELETE = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { supabase } = await requireUser(req);
  const { id } = await ctx.params;
  await deleteTransaction(supabase, id);
  return json({ ok: true });
});
