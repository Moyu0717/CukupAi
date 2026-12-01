import { eventOut, type EventRow } from "@/lib/data";
import { handle, json, readJson } from "@/lib/http";
import { createEvent } from "@/lib/ops";
import { check, requireUser } from "@/lib/supabase";
import { eventArgs } from "@/lib/validate";

export const dynamic = "force-dynamic";

// GET /api/events — all events, soonest first
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const rows = check(await supabase.from("events").select("id,name,date,budget_sen,paid_sen,status").order("date")) as EventRow[];
  return json({ events: rows.map(eventOut) });
});

// POST /api/events {name, date, budget, paid?}
export const POST = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const row = await createEvent(supabase, eventArgs(await readJson(req)));
  return json({ event: eventOut(row) }, 201);
});
