import { normalizeDate } from "@/lib/dates";
import { ApiError, handle, json, readJson } from "@/lib/http";
import { toSen } from "@/lib/money";
import { buildState } from "@/lib/data";
import { check, requireUser } from "@/lib/supabase";

// POST /api/onboarding — create or update the user's profile. Amounts in RM.
export const POST = handle(async (req: Request) => {
  const { supabase, userId } = await requireUser(req);
  const body = await readJson(req);

  // users type 2027-1-1 or 1/1/2027 (Malaysian order) — accept it, then store strict ISO
  const nextIncomeDate = normalizeDate(body.next_income_date);
  if (body.next_income_date != null && body.next_income_date !== "" && nextIncomeDate === null) {
    throw new ApiError(400, "next_income_date must be a date like YYYY-MM-DD or D/M/YYYY");
  }
  const income = incomeRange(body);
  const row: Record<string, unknown> = {
    user_id: userId,
    display_name: typeof body.display_name === "string" ? body.display_name.slice(0, 60) : null,
    language: typeof body.language === "string" ? body.language.slice(0, 20) : "mixed",
    balance_sen: toSen(body.balance, "balance", { allowZero: true }),
    daily_essential_sen: toSen(body.daily_essential, "daily_essential", { allowZero: true }),
    emergency_reserve_sen: body.emergency_reserve == null ? 0 : toSen(body.emergency_reserve, "emergency_reserve", { allowZero: true }),
    next_income_date: nextIncomeDate,
    next_income_sen: body.next_income == null ? null : toSen(body.next_income, "next_income", { allowZero: true }),
    updated_at: new Date().toISOString(),
  };
  // only touch the income-range columns when the caller sent them, so an
  // onboarding before migration 005 still works
  if (income.min !== undefined) row.income_min_sen = income.min;
  if (income.max !== undefined) row.income_max_sen = income.max;

  check(await supabase.from("profiles").upsert(row));
  return json(await buildState(supabase));
});

/** income_min / income_max in RM; undefined = not sent, null = explicit clear. */
function incomeRange(body: Record<string, unknown>): { min: number | null | undefined; max: number | null | undefined } {
  if (body.income_min === undefined && body.income_max === undefined) return { min: undefined, max: undefined };
  const min = body.income_min == null ? null : toSen(body.income_min, "income_min", { allowZero: true });
  const max = body.income_max == null ? null : toSen(body.income_max, "income_max", { allowZero: true });
  if (min != null && max != null && min > max) throw new ApiError(400, "income_min must not be greater than income_max");
  return { min, max };
}
