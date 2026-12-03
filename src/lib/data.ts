import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "./http";
import { project, type LifelineInput, type LifelineResult, type Scenario } from "./lifeline";
import { toRM } from "./money";
import { check } from "./supabase";
import { todayMY } from "./time";
import { addDays } from "./dates";
import {
  birthdayEvents, buildHabits, inferNextIncome, makeDayTyper, priorsFrom, ramadanRanges, todayAllowance, weekendDays,
  type CalendarPeriod, type DayType, type HabitModel, type HabitTx, type Person,
} from "./habits";
import { getHolidays, ownHolidays, type Holiday } from "./holidays";

export interface ProfileRow {
  user_id: string;
  display_name: string | null;
  language: string | null;
  balance_sen: number;
  daily_essential_sen: number;
  emergency_reserve_sen: number;
  next_income_date: string | null;
  next_income_sen: number | null;
  country?: string;
  state_code?: string | null;
  break_daily_sen?: number | null;
  auto_record_notifications?: boolean;
  income_cadence?: "monthly" | "semester" | "none" | null;
  /** Allowance range; the lifeline assumes the low end when there's no exact amount. */
  income_min_sen?: number | null;
  income_max_sen?: number | null;
}

export interface CalendarRow extends CalendarPeriod { id: string; label: string | null }
export interface PersonRow extends Person { relation: string | null }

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
  calendar?: CalendarRow[];
  people?: PersonRow[];
  holidays?: Holiday[];
  /** Past 60 days of expenses not tied to an event, plus today's. */
  habitTxs?: HabitTx[];
  /** 20 most recent transactions (any type), for Milo's delete_transaction tool. */
  recentTxs?: TransactionRow[];
}

export async function loadProfile(supabase: SupabaseClient): Promise<ProfileRow> {
  const profile = check(await supabase.from("profiles").select("*").maybeSingle()) as ProfileRow | null;
  if (!profile) throw new ApiError(409, "Profile not set up yet", { code: "needs_onboarding" });
  return profile;
}

/** v2 tables: until migration 002 is run, behave as if they were empty instead of failing. */
function optional<T>(r: { data: T[] | null; error: { code?: string; message: string } | null }): T[] {
  if (r.error && (r.error.code === "42P01" || r.error.code === "PGRST205" || /does not exist|schema cache/.test(r.error.message))) return [];
  return check(r) as T[];
}

export async function loadSnapshot(supabase: SupabaseClient): Promise<Snapshot> {
  const today = todayMY();
  const profile = await loadProfile(supabase);
  const [events, receivables, calendar, people, txs, hol, recent] = await Promise.all([
    supabase.from("events").select("id,name,date,budget_sen,paid_sen,status").eq("status", "planned").order("date"),
    supabase.from("receivables").select("id,who,amount_sen,received_sen,expected_date,status").eq("status", "pending").order("expected_date"),
    supabase.from("calendar_periods").select("id,kind,label,start_date,end_date").order("start_date"),
    supabase.from("people").select("id,name,relation,birth_month,birth_day,budget_sen").order("birth_month"),
    supabase.from("transactions").select("amount_sen,category,occurred_on")
      .eq("type", "expense").is("event_id", null).gte("occurred_on", addDays(today, -60)).limit(5000),
    getHolidays(profile.country ?? "MY", profile.state_code),
    supabase.from("transactions").select("*").order("created_at", { ascending: false }).limit(20),
  ]);
  const cal = optional(calendar) as CalendarRow[];
  return {
    today,
    profile,
    events: check(events) as EventRow[],
    receivables: check(receivables) as ReceivableRow[],
    calendar: cal,
    people: optional(people) as PersonRow[],
    habitTxs: check(txs) as HabitTx[],
    recentTxs: check(recent) as TransactionRow[],
    holidays: [...hol.holidays, ...ownHolidays(cal)].sort((x, y) => x.date.localeCompare(y.date)),
  };
}

export interface Context {
  typeOf: (date: string) => DayType;
  habits: HabitModel;
  dailyFor: (date: string) => number;
  birthdays: ReturnType<typeof birthdayEvents>;
}

const contexts = new WeakMap<Snapshot, Context>();

/** Day types, habit model and birthday events for a snapshot (computed once per snapshot). */
export function contextOf(s: Snapshot): Context {
  const hit = contexts.get(s);
  if (hit) return hit;
  const hol = s.holidays ?? [];
  const typeOf = makeDayTyper(s.calendar ?? [], new Set(hol.map((h) => h.date)), weekendDays(s.profile.state_code), ramadanRanges(hol));
  const habits = buildHabits({
    today: s.today,
    txs: s.habitTxs ?? [],
    typeOf,
    prior: priorsFrom(s.profile.daily_essential_sen, s.profile.break_daily_sen ?? null),
  });
  const ctx: Context = {
    typeOf,
    habits,
    dailyFor: (d) => habits.by_type[typeOf(d)].daily_sen,
    birthdays: birthdayEvents(s.people ?? [], s.today),
  };
  contexts.set(s, ctx);
  return ctx;
}

export function lifelineInput(s: Snapshot, scenario?: Scenario): LifelineInput {
  const ctx = contextOf(s);
  return {
    today: s.today,
    balance_sen: s.profile.balance_sen,
    daily_essential_sen: s.profile.daily_essential_sen,
    emergency_reserve_sen: s.profile.emergency_reserve_sen,
    next_income_date: inferNextIncome(s.today, s.profile.next_income_date, s.profile.income_cadence, s.calendar ?? []),
    next_income_sen: s.profile.next_income_sen,
    income_min_sen: s.profile.income_min_sen ?? null,
    events: [...s.events, ...ctx.birthdays],
    receivables: s.receivables,
    scenario,
    daily_sen_for: ctx.dailyFor,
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
    days: r.days.map((d) => ({ day: d.day, date: d.date, balance: toRM(d.balance_sen), spend: toRM(d.spend_sen) })),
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
  income_min: p.income_min_sen == null ? null : toRM(p.income_min_sen),
  income_max: p.income_max_sen == null ? null : toRM(p.income_max_sen),
  country: p.country ?? "MY",
  state_code: p.state_code ?? null,
  break_daily: p.break_daily_sen == null ? null : toRM(p.break_daily_sen),
  auto_record_notifications: p.auto_record_notifications ?? false,
  income_cadence: p.income_cadence ?? null,
});

export const habitsOut = (h: HabitModel) => ({
  observed_days: h.observed_days,
  one_offs: h.one_offs,
  by_type: Object.fromEntries(
    Object.entries(h.by_type).map(([k, v]) => [k, { daily: toRM(v.daily_sen), observed_days: v.observed_days, spent: toRM(v.spent_sen) }]),
  ),
  by_category: h.by_category.map((c) => ({ category: c.category, daily: toRM(c.daily_sen) })),
});

/** Today's allowance: what the widget, the ongoing notification and the lock screen show. */
export function buildToday(s: Snapshot, scenario?: Scenario) {
  const ctx = contextOf(s);
  const r = runLifeline(s, scenario);
  const spent = (s.habitTxs ?? []).filter((t) => t.occurred_on === s.today).reduce((a, t) => a + t.amount_sen, 0);
  const predicted = ctx.dailyFor(s.today);
  const a = todayAllowance({
    min_balance_sen: r.min_balance_sen,
    horizon_days: r.horizon_days,
    emergency_reserve_sen: s.profile.emergency_reserve_sen,
    predicted_today_sen: predicted,
    spent_today_sen: spent,
  });
  const daysLeft = r.horizon_days;
  const notification = todayText(s.profile.language, {
    spent: toRM(spent), allowance: toRM(a.allowance_sen), left: toRM(a.left_sen), over: toRM(spent - a.allowance_sen),
    days: daysLeft, estimated: r.horizon_estimated, status: a.status, shortfall: r.shortfall_date,
  });
  return {
    date: s.today,
    day_type: ctx.typeOf(s.today),
    allowance: toRM(a.allowance_sen),
    spent: toRM(spent),
    left: toRM(a.left_sen),
    usual_spend: toRM(predicted),
    status: a.status,
    days_to_income: daysLeft,
    horizon_estimated: r.horizon_estimated,
    safe_to_spend: toRM(r.safe_to_spend_sen),
    risk_date: r.risk_date,
    shortfall_date: r.shortfall_date,
    notification,
  };
}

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
    today_budget: buildToday(snap),
    habits: habitsOut(contextOf(snap).habits),
    events: snap.events.filter((e) => e.date <= until).map(eventOut),
    birthdays: contextOf(snap).birthdays.filter((e) => e.date <= until).map((e) => ({ ...eventOut(e), kind: "birthday" })),
    holidays: (snap.holidays ?? []).filter((h) => h.date >= snap.today && h.date <= until),
    receivables: snap.receivables.map(receivableOut),
    transactions: tx.map(transactionOut),
  };
}

const f2 = (n: number) => n.toFixed(2);

/** Ongoing-notification text in the user's language (ILMUcode review #12). */
export function todayText(
  language: string | null,
  v: { spent: number; allowance: number; left: number; over: number; days: number; estimated: boolean; status: string; shortfall: string | null },
) {
  const lang = language === "ms" ? "ms" : language === "zh" ? "zh" : "en";
  if (lang === "ms") {
    const title = v.status === "over" ? `Melebihi bajet hari ini sebanyak RM${f2(v.over)}` : `RM${f2(v.left)} lagi untuk hari ini`;
    let body = `Belanja RM${f2(v.spent)} daripada RM${f2(v.allowance)} · ${v.days} hari lagi sehingga ${v.estimated ? "akhir tempoh" : "pendapatan seterusnya"}`;
    if (v.shortfall) body += ` · tak cukup duit mulai ${v.shortfall}`;
    return { title, body };
  }
  if (lang === "zh") {
    const title = v.status === "over" ? `今天超支 RM${f2(v.over)}` : `今天还能花 RM${f2(v.left)}`;
    let body = `已花 RM${f2(v.spent)} / RM${f2(v.allowance)} · 距离${v.estimated ? "本期结束" : "下次收入"}还有 ${v.days} 天`;
    if (v.shortfall) body += ` · ${v.shortfall} 起会缺钱`;
    return { title, body };
  }
  const title = v.status === "over" ? `Over today's budget by RM${f2(v.over)}` : `RM${f2(v.left)} left for today`;
  let body = `Spent RM${f2(v.spent)} of RM${f2(v.allowance)} · ${v.days} day${v.days === 1 ? "" : "s"} to ${v.estimated ? "the end of this period" : "next income"}`;
  if (v.shortfall) body += ` · short from ${v.shortfall}`;
  return { title, body };
}
