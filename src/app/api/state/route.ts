import { buildState } from "@/lib/data";
import { handle, json } from "@/lib/http";
import { requireUser } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// GET /api/state — profile, baseline lifeline, upcoming events, pending money, recent transactions.
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  return json(await buildState(supabase));
});
