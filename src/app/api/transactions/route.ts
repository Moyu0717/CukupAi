import { transactionOut, type TransactionRow } from "@/lib/data";
import { handle, json, readJson } from "@/lib/http";
import { recordTransaction } from "@/lib/ops";
import { check, requireUser } from "@/lib/supabase";
import { transactionArgs } from "@/lib/validate";

export const dynamic = "force-dynamic";

// GET /api/transactions?limit=50  |  /api/transactions?month=YYYY-MM (that month's rows, newest first)
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const params = new URL(req.url).searchParams;
  const month = params.get("month");
  if (month !== null && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return json({ error: "month must be YYYY-MM" }, 400);
  if (month) {
    const from = `${month}-01`;
    const [y, m] = month.split("-").map(Number);
    const next = new Date(Date.UTC(y, m, 1)); // month m is 1-based here; Date.UTC(m, ...) is the next month
    const to = next.toISOString().slice(0, 10);
    const rows = check(
      await supabase.from("transactions").select("*").gte("occurred_on", from).lt("occurred_on", to).order("occurred_on", { ascending: false }).limit(500),
    ) as TransactionRow[];
    return json({ transactions: rows.map(transactionOut) });
  }
  const limit = Math.min(200, Math.max(1, Number(params.get("limit")) || 50));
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
