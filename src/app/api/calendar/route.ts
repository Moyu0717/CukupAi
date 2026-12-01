import { handle, json, readJson } from "@/lib/http";
import { check, requireUser } from "@/lib/supabase";
import { calendarArgs } from "@/lib/validate";

export const dynamic = "force-dynamic";
const COLS = "id,kind,label,start_date,end_date";

// GET /api/calendar — academic calendar periods (term / break / exam)
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  return json({ periods: check(await supabase.from("calendar_periods").select(COLS).order("start_date")) });
});

// POST /api/calendar {kind, label?, start_date, end_date} or {periods: [...]} to save several at once
export const POST = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const body = await readJson(req);
  const list = Array.isArray(body.periods) ? (body.periods as Record<string, unknown>[]).slice(0, 50) : [body];
  const rows = check(await supabase.from("calendar_periods").insert(list.map(calendarArgs)).select(COLS));
  return json({ periods: rows }, 201);
});
