import { addDays, isIsoDate } from "@/lib/dates";
import { loadProfile } from "@/lib/data";
import { getHolidays } from "@/lib/holidays";
import { handle, json } from "@/lib/http";
import { requireUser } from "@/lib/supabase";
import { todayMY } from "@/lib/time";

export const dynamic = "force-dynamic";

// GET /api/holidays?from=&to= — public holidays for the user's country / state (default next 90 days).
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const p = new URL(req.url).searchParams;
  const from = isIsoDate(p.get("from")) ? p.get("from")! : todayMY();
  const to = isIsoDate(p.get("to")) ? p.get("to")! : addDays(from, 90);
  const profile = await loadProfile(supabase);
  const { holidays, source } = await getHolidays(profile.country ?? "MY", profile.state_code);
  return json({
    country: profile.country ?? "MY",
    state_code: profile.state_code ?? null,
    holidays: holidays.filter((h) => h.date >= from && h.date <= to),
    source: source ? "officeholidays.com" : null,
  });
});
