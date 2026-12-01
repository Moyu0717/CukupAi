import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "./http";
import { project, type LifelineInput, type LifelineResult, type Scenario } from "./lifeline";
import { toRM } from "./money";
import { check } from "./supabase";
import { todayMY } from "./time";
import { addDays } from "./dates";

export interface ProfileRow {
  user_id: string;
  display_name: string | null;
  language: string | null;
  balance_sen: number;
  daily_essential_sen: number;
  emergency_reserve_sen: number;
  next_income_date: string | null;
  next_income_sen: number | null;
}

export interface EventRow {
  id: string;
  name: string;
  date: string;
  budget_sen: number;
  paid_sen: number;
  status: "planned" | "cancelled" | "completed";
}

export interface ReceivableRow {
  id: string;
  who: string;
  amount_sen: number;
  received_sen: number;
  expected_date: string | null;
  status: "pending" | "settled";
}

export interface TransactionRow {
  id: string;
  type: "expense" | "income";
  amount_sen: number;
  category: string;
  note: string | null;
  occurred_on: string;
  source: string;
  event_id: string | null;
  created_at: string;
}

export interface Snapshot {
  today: string;
  profile: ProfileRow;
  events: EventRow[];
  receivables: ReceivableRow[];
}

export async function loadProfile(supabase: SupabaseClient): Promise<ProfileRow> {
  const profile = check(await supabase.from("profiles").select("*").maybeSingle()) as ProfileRow | null;
  if (!profile) throw new ApiError(409, "Profile not set up yet", { code: "needs_onboarding" });
  return profile;
}

export async function loadSnapshot(supabase: SupabaseClient): Promise<Snapshot> {
  const today = todayMY();
  const [profile, events, receivables] = await Promise.all([
    loadProfile(supabase),
    supabase.from("events").select("id,name,date,budget_sen,paid_sen,status").eq("status", "planned").order("date"),
    supabase.from("receivables").select("id,who,amount_sen,received_sen,expected_date,status").eq("status", "pending").order("expected_date"),
  ]);
  return {
    today,
    profile,
    events: check(events) as EventRow[],
    receivables: check(receivables) as ReceivableRow[],
  };
}

export function lifelineInput(s: Snapshot, scenario?: Scenario): LifelineInput {
  return {
    today: s.today,
    balance_sen: s.profile.balance_sen,
    daily_essential_sen: s.profile.daily_essential_sen,
    emergency_reserve_sen: s.profile.emergency_reserve_sen,
    next_income_date: s.profile.next_income_date,
    events: s.events,
    receivables: s.receivables,
    scenario,
  };
}

export function runLifeline(s: Snapshot, scenario?: Scenario): LifelineResult {
  return project(lifelineInput(s, scenario));
}

// ---- Serializers: everything leaving the API is in RM ----

export function lifelineOut(r: LifelineResult) {
  return {
    safe_to_spend: toRM(r.safe_to_spend_sen),
    end_balance: toRM(r.end_balance_sen),
    min_balance: toRM(r.min_balance_sen),
    risk_date: r.risk_date,
    shortfall_date: r.shortfall_date,
    horizon_days: r.horizon_days,
    horizon_estimated: r.horizon_estimated,
    days: r.days.map((d) => ({ day: d.day, date: d.date, balance: toRM(d.balance_sen) })),
  };
}

export const profileOut = (p: ProfileRow) => ({
  display_name: p.display_name,
  language: p.language,
  balance: toRM(p.balance_sen),
  daily_essential: toRM(p.daily_essential_sen),
  emergency_reserve: toRM(p.emergency_reserve_sen),
  next_income_date: p.next_income_date,
  next_income: p.next_income_sen == null ? null : toRM(p.next_income_sen),
});

export const eventOut = (e: EventRow) => ({
  id: e.id, name: e.name, date: e.date, budget: toRM(e.budget_sen), paid: toRM(e.paid_sen), status: e.status,
});

export const receivableOut = (r: ReceivableRow) => ({
  id: r.id, who: r.who, amount: toRM(r.amount_sen), received: toRM(r.received_sen), expected_date: r.expected_date, status: r.status,
});

export const transactionOut = (t: TransactionRow) => ({
  id: t.id, type: t.type, amount: toRM(t.amount_sen), category: t.category, note: t.note,
  occurred_on: t.occurred_on, source: t.source, event_id: t.event_id, created_at: t.created_at,
});

/** Everything the home page needs, in one response. */
export async function buildState(supabase: SupabaseClient) {
  const snap = await loadSnapshot(supabase);
  const tx = check(
    await supabase.from("transactions").select("*").order("created_at", { ascending: false }).limit(20),
  ) as TransactionRow[];
  const until = addDays(snap.today, 14);
  return {
    today: snap.today,
    profile: profileOut(snap.profile),
    lifeline: lifelineOut(runLifeline(snap)),
    events: snap.events.filter((e) => e.date <= until).map(eventOut),
    receivables: snap.receivables.map(receivableOut),
    transactions: tx.map(transactionOut),
  };
}
