import { nextBirthday, type Person } from "@/lib/habits";
import { handle, json, readJson } from "@/lib/http";
import { toRM } from "@/lib/money";
import { check, requireUser } from "@/lib/supabase";
import { todayMY } from "@/lib/time";
import { personArgs } from "@/lib/validate";

export const dynamic = "force-dynamic";
const COLS = "id,name,relation,birth_month,birth_day,budget_sen";

const out = (p: Person & { relation: string | null }, today: string) => ({
  id: p.id, name: p.name, relation: p.relation, birth_month: p.birth_month, birth_day: p.birth_day, budget: toRM(p.budget_sen),
  next: nextBirthday(today, p.birth_month, p.birth_day),
});

// GET /api/people — birthdays that cost money, with the next date
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const today = todayMY();
  const rows = check(await supabase.from("people").select(COLS)) as (Person & { relation: string | null })[];
  return json({ people: rows.map((p) => out(p, today)).sort((a, b) => a.next.localeCompare(b.next)) });
});

// POST /api/people {name, relation?, birthday: "MM-DD", budget}
export const POST = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const row = check(await supabase.from("people").insert(personArgs(await readJson(req))).select(COLS).single()) as Person & { relation: string | null };
  return json({ person: out(row, todayMY()) }, 201);
});
