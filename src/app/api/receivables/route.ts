import { receivableOut, type ReceivableRow } from "@/lib/data";
import { handle, json, readJson } from "@/lib/http";
import { createReceivable } from "@/lib/ops";
import { check, requireUser } from "@/lib/supabase";
import { receivableArgs } from "@/lib/validate";

export const dynamic = "force-dynamic";

// GET /api/receivables — pending first
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const rows = check(await supabase.from("receivables").select("*").order("status").order("expected_date")) as ReceivableRow[];
  return json({ receivables: rows.map(receivableOut) });
});

// POST /api/receivables {who, amount, expected_date?} — money owed to the user. Not counted as cash.
export const POST = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const row = await createReceivable(supabase, receivableArgs(await readJson(req)));
  return json({ receivable: receivableOut(row) }, 201);
});
