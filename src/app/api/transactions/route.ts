import { transactionOut, type TransactionRow } from "@/lib/data";
import { handle, json, readJson } from "@/lib/http";
import { recordTransaction } from "@/lib/ops";
import { check, requireUser } from "@/lib/supabase";
import { transactionArgs } from "@/lib/validate";

export const dynamic = "force-dynamic";

// GET /api/transactions?limit=50
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const limit = Math.min(200, Math.max(1, Number(new URL(req.url).searchParams.get("limit")) || 50));
  const rows = check(await supabase.from("transactions").select("*").order("created_at", { ascending: false }).limit(limit)) as TransactionRow[];
  return json({ transactions: rows.map(transactionOut) });
});

// POST /api/transactions {type, amount, category, note?, occurred_on?, event_id?, force?}
// 409 {code:"possible_duplicate"} if the same entry was made in the last 10 minutes; resend with force:true.
export const POST = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const body = await readJson(req);
  const row = await recordTransaction(supabase, transactionArgs(body), "manual", body.force === true);
  return json({ transaction: transactionOut(row) }, 201);
});
