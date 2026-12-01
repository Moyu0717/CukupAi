import { isIsoDate } from "@/lib/dates";
import { ApiError, handle, json, readJson } from "@/lib/http";
import { toSen } from "@/lib/money";
import { buildState } from "@/lib/data";
import { check, requireUser } from "@/lib/supabase";

// POST /api/onboarding — create or update the user's profile. Amounts in RM.
export const POST = handle(async (req: Request) => {
  const { supabase, userId } = await requireUser(req);
  const body = await readJson(req);

  if (body.next_income_date != null && !isIsoDate(body.next_income_date)) {
    throw new ApiError(400, "next_income_date must be YYYY-MM-DD");
  }
  const row = {
    user_id: userId,
    display_name: typeof body.display_name === "string" ? body.display_name.slice(0, 60) : null,
    language: typeof body.language === "string" ? body.language.slice(0, 20) : "mixed",
    balance_sen: toSen(body.balance, "balance", { allowZero: true }),
    daily_essential_sen: toSen(body.daily_essential, "daily_essential", { allowZero: true }),
    emergency_reserve_sen: body.emergency_reserve == null ? 0 : toSen(body.emergency_reserve, "emergency_reserve", { allowZero: true }),
    next_income_date: (body.next_income_date as string | null | undefined) ?? null,
    next_income_sen: body.next_income == null ? null : toSen(body.next_income, "next_income", { allowZero: true }),
    updated_at: new Date().toISOString(),
  };
  check(await supabase.from("profiles").upsert(row));
  return json(await buildState(supabase));
});
