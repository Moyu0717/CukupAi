import { lifelineOut, loadSnapshot, runLifeline } from "@/lib/data";
import { handle, json } from "@/lib/http";
import { toRM } from "@/lib/money";
import { scenarioFromQuery } from "@/lib/scenario";
import { requireUser } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// GET /api/lifeline?extra=100&onTime=1&override_<eventId>=120 — what-if, never writes.
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const scenario = scenarioFromQuery(new URL(req.url).searchParams);
  const snap = await loadSnapshot(supabase);
  const baseline = runLifeline(snap);
  const simulated = runLifeline(snap, scenario);
  return json({
    baseline: lifelineOut(baseline),
    simulated: lifelineOut(simulated),
    delta_end_balance: toRM(simulated.end_balance_sen - baseline.end_balance_sen),
  });
});
