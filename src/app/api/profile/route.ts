import { buildState, loadProfile } from "@/lib/data";
import { ApiError, handle, json, readJson } from "@/lib/http";
import { check, requireUser } from "@/lib/supabase";
import { profilePatch } from "@/lib/validate";

// PATCH /api/profile — settings: state_code, country, break_daily, auto_record_notifications, and the onboarding numbers.
export const PATCH = handle(async (req: Request) => {
  const { supabase, userId } = await requireUser(req);
  const body = await readJson(req);
  const patch = profilePatch(body);

  // when only one end of the income range is sent, compare against the stored
  // other end so min>max fails with a clean 400 instead of the DB constraint's 500
  if (patch.income_min_sen !== undefined || patch.income_max_sen !== undefined) {
    const stored = await loadProfile(supabase);
    const min = patch.income_min_sen !== undefined ? (patch.income_min_sen as number | null) : (stored?.income_min_sen ?? null);
    const max = patch.income_max_sen !== undefined ? (patch.income_max_sen as number | null) : (stored?.income_max_sen ?? null);
    if (min != null && max != null && min > max) throw new ApiError(400, "income_min must not be greater than income_max");
  }

  const rows = check(await supabase.from("profiles").update(patch).eq("user_id", userId).select("user_id")) as unknown[];
  if (!rows.length) throw new ApiError(409, "Profile not set up yet", { code: "needs_onboarding" });
  return json(await buildState(supabase));
});
