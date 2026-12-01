import { buildState } from "@/lib/data";
import { ApiError, handle, json, readJson } from "@/lib/http";
import { check, requireUser } from "@/lib/supabase";
import { profilePatch } from "@/lib/validate";

// PATCH /api/profile — settings: state_code, country, break_daily, auto_record_notifications, and the onboarding numbers.
export const PATCH = handle(async (req: Request) => {
  const { supabase, userId } = await requireUser(req);
  const rows = check(await supabase.from("profiles").update(profilePatch(await readJson(req))).eq("user_id", userId).select("user_id")) as unknown[];
  if (!rows.length) throw new ApiError(409, "Profile not set up yet", { code: "needs_onboarding" });
  return json(await buildState(supabase));
});
