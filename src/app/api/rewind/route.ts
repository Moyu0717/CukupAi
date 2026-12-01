import { loadSnapshot } from "@/lib/data";
import { handle, json } from "@/lib/http";
import { findRewindTransactions, rewind } from "@/lib/rewind";
import { requireUser } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// GET /api/rewind?transaction_id=… | ?category=food&days=30 | ?keyword=bubble tea&days=14
// "What if I hadn't bought it?" Never writes.
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const p = new URL(req.url).searchParams;
  const snap = await loadSnapshot(supabase);
  const txs = await findRewindTransactions(supabase, snap.today, {
    transaction_id: p.get("transaction_id") ?? undefined,
    category: p.get("category") ?? undefined,
    keyword: p.get("keyword") ?? undefined,
    days: p.get("days") ? Number(p.get("days")) : undefined,
  });
  return json(rewind(snap, txs));
});
