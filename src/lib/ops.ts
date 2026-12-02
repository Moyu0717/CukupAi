import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "./http";
import type { EventRow, ProfileRow, ReceivableRow, TransactionRow } from "./data";
import { check } from "./supabase";
import { addDays } from "./dates";
import { todayMY } from "./time";
import type { EventArgs, ReceivableArgs, TransactionArgs } from "./validate";

// The only places that change money. Used by the manual endpoints and by Milo's confirm step.

const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

function rpcError(message: string): never {
  if (/not found/.test(message)) throw new ApiError(404, message);
  if (/already settled|outstanding|positive/.test(message)) throw new ApiError(400, message);
  throw new ApiError(500, `Database error: ${message}`);
}

/** Same type, amount and category in the last 10 minutes? */
export async function findDuplicate(supabase: SupabaseClient, a: TransactionArgs): Promise<TransactionRow | null> {
  const since = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString();
  const rows = check(
    await supabase
      .from("transactions")
      .select("*")
      .eq("type", a.type)
      .eq("amount_sen", a.amount_sen)
      .eq("category", a.category)
      .gte("created_at", since)
      .limit(1),
  ) as TransactionRow[];
  return rows[0] ?? null;
}

/**
 * When an income is recorded on/after next_income_date, the money has arrived:
 * stop projecting it as a future flow, or it gets counted twice (balance + flow).
 * Monthly cadence rolls the expectation forward a month instead of clearing it.
 */
async function clearArrivedIncome(supabase: SupabaseClient, a: TransactionArgs): Promise<void> {
  if (a.type !== "income") return;
  const p = check(await supabase.from("profiles").select("user_id,next_income_date,income_cadence").maybeSingle()) as
    | Pick<ProfileRow, "user_id" | "next_income_date" | "income_cadence">
    | null;
  if (!p?.next_income_date) return;
  const occurred = a.occurred_on ?? todayMY();
  if (occurred < p.next_income_date) return;
  const nextDate = p.income_cadence === "monthly" ? addDays(p.next_income_date, 30) : null;
  // PostgREST rejects an UPDATE without a WHERE clause, and supabase-js reports
  // failures as {error} instead of throwing — filter and check, but never fail
  // the already-recorded transaction over this cleanup.
  const { error } = await supabase
    .from("profiles")
    .update({ next_income_date: nextDate, next_income_sen: null, updated_at: new Date().toISOString() })
    .eq("user_id", p.user_id);
  if (error) console.error("clearArrivedIncome failed:", error.message);
}

export async function recordTransaction(
  supabase: SupabaseClient,
  a: TransactionArgs,
  source: "voice" | "chat" | "manual" | "notification",
  force = false,
): Promise<TransactionRow> {
  if (!force) {
    const dup = await findDuplicate(supabase, a);
    if (dup) throw new ApiError(409, "Looks like a duplicate", { code: "possible_duplicate", duplicate_id: dup.id });
  }
  const { data, error } = await supabase.rpc("add_transaction", {
    p_type: a.type,
    p_amount_sen: a.amount_sen,
    p_category: a.category,
    p_note: a.note,
    p_occurred_on: a.occurred_on,
    p_source: source,
    p_event_id: a.event_id,
  });
  if (error) rpcError(error.message);
  await clearArrivedIncome(supabase, a);
  return data as TransactionRow;
}

export async function deleteTransaction(supabase: SupabaseClient, id: string): Promise<void> {
  const { error } = await supabase.rpc("delete_transaction", { p_id: id });
  if (error) rpcError(error.message);
}

export async function createEvent(supabase: SupabaseClient, a: EventArgs): Promise<EventRow> {
  return check(await supabase.from("events").insert(a).select().single()) as EventRow;
}

export async function createReceivable(supabase: SupabaseClient, a: ReceivableArgs): Promise<ReceivableRow> {
  return check(await supabase.from("receivables").insert(a).select().single()) as ReceivableRow;
}

export async function settleReceivable(supabase: SupabaseClient, id: string, amount_sen?: number): Promise<ReceivableRow> {
  let amount = amount_sen;
  if (amount == null) {
    const r = check(await supabase.from("receivables").select("*").eq("id", id).maybeSingle()) as ReceivableRow | null;
    if (!r) throw new ApiError(404, "receivable not found");
    amount = r.amount_sen - r.received_sen;
  }
  const { data, error } = await supabase.rpc("settle_receivable", { p_id: id, p_amount_sen: amount });
  if (error) rpcError(error.message);
  return data as ReceivableRow;
}
