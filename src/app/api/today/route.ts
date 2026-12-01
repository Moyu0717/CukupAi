import { buildToday, loadSnapshot } from "@/lib/data";
import { handle, json } from "@/lib/http";
import { requireUser } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// GET /api/today — today's allowance for the home screen, widget, ongoing notification and lock screen.
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  return json(buildToday(await loadSnapshot(supabase)));
});
