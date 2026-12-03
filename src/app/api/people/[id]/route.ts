import { nextBirthday, type Person } from "@/lib/habits";
import { ApiError, handle, json, readJson } from "@/lib/http";
import { toRM } from "@/lib/money";
import { check, requireUser } from "@/lib/supabase";
import { todayMY } from "@/lib/time";
import { personPatch } from "@/lib/validate";

export const dynamic = "force-dynamic";
const COLS = "id,name,relation,birth_month,birth_day,budget_sen";

const out = (p: Person & { relation: string | null }, today: string) => ({
  id: p.id, name: p.name, relation: p.relation, birth_month: p.birth_month, birth_day: p.birth_day, budget: toRM(p.budget_sen),
  next: nextBirthday(today, p.birth_month, p.birth_day),
});

// PATCH /api/people/:id {name?, relation?, birthday?, birth_month?, birth_day?, budget?}
export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { supabase } = await requireUser(req);
  const { id } = await ctx.params;
  const rows = check(
    await supabase.from("people").update(personPatch(await readJson(req))).eq("id", id).select(COLS),
  ) as (Person & { relation: string | null })[];
  if (!rows[0]) throw new ApiError(404, "person not found");
  return json({ person: out(rows[0], todayMY()) });
});

// DELETE /api/people/:id
export const DELETE = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { supabase } = await requireUser(req);
  const { id } = await ctx.params;
  const rows = check(await supabase.from("people").delete().eq("id", id).select("id")) as unknown[];
  if (!rows.length) throw new ApiError(404, "person not found");
  return json({ ok: true });
});
