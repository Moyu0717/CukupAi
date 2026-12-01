import { contextOf, habitsOut, loadSnapshot } from "@/lib/data";
import { handle, json } from "@/lib/http";
import { requireUser } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// GET /api/habits — usual daily spend by type of day and by category (last 60 days, blended with the estimate).
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const snap = await loadSnapshot(supabase);
  return json(habitsOut(contextOf(snap).habits));
});
