import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "./dates";
import { buildToday, runLifeline, type Snapshot, type TransactionRow } from "./data";
import { ApiError } from "./http";
import { toRM } from "./money";
import { check } from "./supabase";

// Time rewind: "what if I had NOT made these past purchases?" Add the money back and re-run
// the same engine as What-if. Nothing is written.

export interface RewindTarget {
  transaction_id?: string;
  category?: string;
  keyword?: string;
  days?: number;
}

export async function findRewindTransactions(supabase: SupabaseClient, today: string, t: RewindTarget): Promise<TransactionRow[]> {
  if (t.transaction_id) {
    const row = check(await supabase.from("transactions").select("*").eq("id", t.transaction_id).maybeSingle()) as TransactionRow | null;
    if (!row) throw new ApiError(404, "transaction not found");
    return [row];
  }
  if (!t.category && !t.keyword) throw new ApiError(400, "Give transaction_id, category or keyword");
  if (t.days != null && !Number.isFinite(t.days)) throw new ApiError(400, "days must be a number");
  const days = Math.min(Math.max(Math.round(t.days ?? 30), 1), 365);
  let q = supabase.from("transactions").select("*").eq("type", "expense").gte("occurred_on", addDays(today, -days)).order("occurred_on", { ascending: false }).limit(500);
  if (t.category) q = q.eq("category", t.category.toLowerCase());
  if (t.keyword) q = q.ilike("note", `%${t.keyword.replace(/[%_\\]/g, "").slice(0, 40)}%`);
  return check(await q) as TransactionRow[];
}

/** Money that would still be here: expenses come back, incomes go away. */
export function rewind(s: Snapshot, txs: TransactionRow[]) {
  const delta = txs.reduce((a, t) => a + (t.type === "expense" ? t.amount_sen : -t.amount_sen), 0);
  const rewound: Snapshot = { ...s, profile: { ...s.profile, balance_sen: s.profile.balance_sen + delta } };
  const before = runLifeline(s);
  const after = runLifeline(rewound);
  const tBefore = buildToday(s);
  const tAfter = buildToday(rewound);
  const pick = (r: typeof before, t: typeof tBefore) => ({
    safe_to_spend: toRM(r.safe_to_spend_sen),
    end_balance: toRM(r.end_balance_sen),
    risk_date: r.risk_date,
    shortfall_date: r.shortfall_date,
    allowance_today: t.allowance,
  });
  const usual = Math.max(1, Math.round(after.days.slice(1).reduce((a, d) => a + d.spend_sen, 0) / Math.max(1, after.horizon_days)));
  return {
    count: txs.length,
    amount: toRM(delta),
    transactions: txs.slice(0, 20).map((t) => ({ id: t.id, amount: toRM(t.amount_sen), type: t.type, category: t.category, note: t.note, occurred_on: t.occurred_on })),
    actual: pick(before, tBefore),
    rewound: pick(after, tAfter),
    /** How many more days of normal spending that money would have covered. */
    extra_days_covered: Math.round((delta / usual) * 10) / 10,
  };
}
