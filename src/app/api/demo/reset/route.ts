import { buildState } from "@/lib/data";
import { ApiError, handle, json } from "@/lib/http";
import { requireUser } from "@/lib/supabase";

// POST /api/demo/reset — reload the demo numbers for the signed-in user (needs supabase/demo.sql).
// Only enabled when ALLOW_DEMO_RESET=1, so real users can never wipe their data by accident.
export const POST = handle(async (req: Request) => {
  if (process.env.ALLOW_DEMO_RESET !== "1") throw new ApiError(404, "Not found");
  const { supabase } = await requireUser(req);
  const { error } = await supabase.rpc("reset_demo");
  if (error) throw new ApiError(500, `Database error: ${error.message}`);
  return json(await buildState(supabase));
});
