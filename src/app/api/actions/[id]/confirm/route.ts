import { buildState } from "@/lib/data";
import { handle, json } from "@/lib/http";
import { confirmAction } from "@/lib/milo";
import { requireUser } from "@/lib/supabase";

// POST /api/actions/:id/confirm -> new state
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { supabase } = await requireUser(req);
  const { id } = await ctx.params;
  await confirmAction(supabase, id);
  return json(await buildState(supabase));
});
