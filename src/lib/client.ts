"use client";

// ── Frontend API layer ──────────────────────────────────────────
// Mirrors the real backend contracts in src/app/api. Two modes:
//  - live: Supabase session token attached to every request
//  - preview: no Supabase keys configured — deterministic sample data
//    so the UI can be demonstrated. Clearly labelled in the UI.

export interface Profile {
  display_name: string | null;
  language: string | null;
  balance: number;
  daily_essential: number;
  emergency_reserve: number;
  next_income_date: string | null;
  next_income: number | null;
  state_code?: string | null;
  income_cadence?: "monthly" | "semester";
  auto_record_notifications?: boolean;
}

export type DayType = "class_weekday" | "class_weekend" | "break" | "holiday" | "ramadan";

export interface Lifeline {
  safe_to_spend: number;
  end_balance: number;
  min_balance: number;
  risk_date: string | null;
  shortfall_date: string | null;
  horizon_days: number;
  horizon_estimated: boolean;
  days: { day: number; date: string; balance: number; spend: number }[];
}

export interface TodayBudget {
  date: string;
  day_type: DayType;
  allowance: number;     // today's budget
  spent: number;         // spent today (not counting planned events)
  left: number;          // allowance - spent, never below 0
  usual_spend: number;   // habit model for this kind of day
  status: "ok" | "tight" | "over";
  days_to_income: number;
  horizon_estimated: boolean;
  safe_to_spend: number;
  risk_date: string | null;
  shortfall_date: string | null;
  notification: { title: string; body: string };
}

export interface Habits {
  observed_days: number;
  one_offs: number; // big single purchases left out of "usual" spending
  by_type: Record<DayType, { daily: number; observed_days: number; spent: number }>;
  by_category: { category: string; daily: number }[];
}

export interface Holiday {
  date: string;
  name: string;
}

export type BirthdayItem = EventItem & { kind: "birthday" };

export interface EventItem {
  id: string;
  name: string;
  date: string;
  budget: number;
  paid: number;
  status: "planned" | "cancelled" | "completed";
}

export interface Receivable {
  id: string;
  who: string;
  amount: number;
  received: number;
  expected_date: string | null;
  status: "pending" | "settled";
}

export interface Transaction {
  id: string;
  type: "expense" | "income";
  amount: number;
  category: string;
  note: string | null;
  occurred_on: string;
  source: string;
  event_id: string | null;
  created_at: string;
}

// Mirrors buildState() in src/lib/data.ts, including the v2 fields.
export interface StateResponse {
  today: string;
  profile: Profile;
  lifeline: Lifeline;
  today_budget: TodayBudget;
  habits: Habits;
  events: EventItem[];
  birthdays: (EventItem & { kind: "birthday" })[];
  holidays: Holiday[];
  receivables: Receivable[];
  transactions: Transaction[];
}

export interface ChatAction {
  id: string;
  tool_name: string;
  args: Record<string, unknown>;
  possible_duplicate: boolean;
}

export interface ChatResponse {
  reply: string;
  actions: ChatAction[];
  preview?: { safe_to_spend_before: number; safe_to_spend_after: number };
  simulation?: {
    baseline: Lifeline;
    simulated: Lifeline;
    alternative: Lifeline | null;
    delta_end_balance: number;
  } | null;
}

export interface WhatIfResponse {
  baseline: Lifeline;
  simulated: Lifeline;
  delta_end_balance: number;
}

// ── Auth (Supabase: email + password; legacy magic links) ────────

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON);

type Session = { access_token: string; user: { email?: string } | null };

let session: Session | null = null;
const listeners = new Set<() => void>();
// One shared Supabase client: each createClient() call would get its own
// localStorage session, and only a shared instance can push token refreshes
// to this module via onAuthStateChange.
let sharedSb: Awaited<ReturnType<typeof import("@supabase/supabase-js").createClient>> | null = null;

async function getSupabase() {
  if (!sharedSb) {
    const { createClient } = await import("@supabase/supabase-js");
    sharedSb = createClient(SUPABASE_URL!, SUPABASE_ANON!);
    // keep the cached access token fresh: supabase-js refreshes it in the
    // background, and without this listener every API call would keep using
    // the token captured at page load until it expires (~1h).
    sharedSb.auth.onAuthStateChange((_event, s) => {
      // a sign-out event must null the cache, not keep the stale token
      session = s ? { access_token: s.access_token, user: { email: s.user?.email } } : null;
      notify();
    });
  }
  return sharedSb;
}

function notify() {
  listeners.forEach((l) => l());
}

export function onSessionChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getSession() {
  return session;
}

export async function sendMagicLink(email: string): Promise<void> {
  if (!supabaseConfigured) throw new Error("Supabase is not configured in this deployment.");
  const sb = await getSupabase();
  const { error } = await sb.auth.signInWithOtp({ email });
  if (error) throw new Error(error.message);
}

// Email + password, same as the mobile app. Email confirmation is off in our
// Supabase, so a successful sign-up returns a session and signs straight in.
export async function signInWithPassword(email: string, password: string): Promise<void> {
  if (!supabaseConfigured) throw new Error("Supabase is not configured in this deployment.");
  const sb = await getSupabase();
  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(error.message);
  if (data.session) {
    session = { access_token: data.session.access_token, user: { email: data.session.user.email } };
    notify();
  }
}

export async function signUpWithPassword(email: string, password: string): Promise<void> {
  if (!supabaseConfigured) throw new Error("Supabase is not configured in this deployment.");
  const sb = await getSupabase();
  const { data, error } = await sb.auth.signUp({ email: email.trim(), password });
  if (error) throw new Error(error.message);
  if (data.session) {
    session = { access_token: data.session.access_token, user: { email: data.session.user.email } };
    notify();
  } else {
    // shouldn't happen with confirmation off, but don't fail silently
    throw new Error("Account created. Please sign in.");
  }
}

export async function tryRestoreSession(): Promise<void> {
  if (!supabaseConfigured || session) return;
  try {
    const sb = await getSupabase();
    const { data } = await sb.auth.getSession();
    const s = data.session;
    if (s) {
      session = { access_token: s.access_token, user: { email: s.user.email } };
      notify();
    }
  } catch {
    /* not signed in */
  }
}

// Detect ?token=... / hash magic-link returns, exchange for a session.
export async function tryCompleteMagicLink(): Promise<boolean> {
  if (!supabaseConfigured) return false;
  if (typeof window === "undefined") return false;
  const hasHash = window.location.hash.includes("access_token") || window.location.search.includes("code=");
  if (!hasHash) return false;
  try {
    const sb = await getSupabase();
    const { data } = await sb.auth.getSession();
    const s = data.session;
    if (s) {
      session = { access_token: s.access_token, user: { email: s.user.email } };
      notify();
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

export async function signOutLocal(): Promise<void> {
  session = null;
  try {
    if (supabaseConfigured) {
      // sign out through supabase-js so the persisted localStorage session is removed,
      // otherwise a page reload silently signs the user back in
      const sb = await getSupabase();
      await sb.auth.signOut();
    }
  } catch {
    /* best effort — the in-memory session is already cleared */
  }
  // belt-and-braces: no API call after sign-out may send the old token,
  // even if a background auth event raced with the clearing above
  session = null;
  sharedSb = null;
  notify();
}

// ── Password reset (the routes are no-auth / Bearer-token APIs) ──

// Sends the recovery email. Always resolves on success; the route answers
// 200 { ok: true } even for unknown emails so it can't be used to probe.
export async function requestPasswordReset(email: string): Promise<void> {
  await post<{ ok: boolean }>("/api/auth/forgot-password", { email: email.trim() });
}

// Sets a new password for the current session (the recovery session from the
// email link, or the normal one after sign-in).
export async function resetPassword(newPassword: string): Promise<void> {
  await post<{ ok: boolean }>("/api/auth/reset-password", { password: newPassword });
}

// ── fetch helpers ───────────────────────────────────────────────

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(init?.headers as Record<string, string>) };
  if (session) headers.Authorization = `Bearer ${session.access_token}`;
  const res = await fetch(path, { ...init, headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, body.error || `Request failed (${res.status})`, body.code);
  }
  return body as T;
}

export const get = <T,>(path: string) => api<T>(path);
export const post = <T,>(path: string, body?: unknown) =>
  api<T>(path, { method: "POST", body: JSON.stringify(body ?? {}) });

// multipart upload: returns the raw Response (the caller reads it, e.g. res.json()).
// Deliberately does NOT go through api() — that would force a JSON Content-Type
// (dropping the FormData boundary) and swallow the Response object.
export async function upload(path: string, form: FormData): Promise<Response> {
  const headers: Record<string, string> = {};
  if (session) headers.Authorization = `Bearer ${session.access_token}`;
  return fetch(path, { method: "POST", body: form, headers });
}

// ── API surface ─────────────────────────────────────────────────

export const fetchState = () => get<StateResponse>("/api/state");
export const fetchWhatIf = (extra: number, onTime: boolean) =>
  get<WhatIfResponse>(`/api/lifeline?extra=${extra}&onTime=${onTime ? 1 : 0}`);
export const sendChat = (
  message: string,
  history: { role: "user" | "assistant"; content: string }[],
  persona?: "gentle" | "sassy" | "coach",
) =>
  post<ChatResponse>("/api/chat", persona ? { message, history, persona } : { message, history });
export const confirmAction = (id: string) => post<StateResponse>(`/api/actions/${id}/confirm`);
export const rejectAction = (id: string) => post<StateResponse>(`/api/actions/${id}/reject`);
export const saveOnboarding = (p: {
  display_name?: string;
  balance: number;
  daily_essential: number;
  emergency_reserve?: number;
  next_income_date?: string | null;
  next_income?: number | null;
  income_min?: number | null;
  income_max?: number | null;
}) => post<StateResponse>("/api/onboarding", p);
export const patchProfile = (p: Partial<{ display_name: string; language: string; state_code: string | null; daily_essential: number; next_income_date: string | null; next_income: number | null; income_cadence: "monthly" | "semester"; balance: number }>) => api<StateResponse>("/api/profile", { method: "PATCH", body: JSON.stringify(p) });
export const deleteMyData = () => api<{ ok: true }>("/api/me", { method: "DELETE" });
export const createTransaction =(t: {
  type: "expense" | "income";
  amount: number;
  category: string;
  note?: string;
  occurred_on?: string;
  force?: boolean;
  event_id?: string;
}) => post<{ transaction: Transaction }>("/api/transactions", t);
export const updateTransaction = (id: string, p: { amount?: number; category?: string; note?: string | null; occurred_on?: string; type?: "expense" | "income"; event_id?: string | null }) => api<{ transaction: Transaction }>(`/api/transactions/${id}`, { method: "PATCH", body: JSON.stringify(p) });
export const deleteTransaction = (id: string) => api(`/api/transactions/${id}`, { method: "DELETE" });
export const fetchTransactions = () => get<{ transactions: Transaction[] }>("/api/transactions?limit=100");
export const fetchEvents = () => get<{ events: EventItem[] }>("/api/events");
export const createEvent = (e: { name: string; date: string; budget: number; paid?: number }) =>
  post<{ event: EventItem }>("/api/events", e);
export const patchEvent = (id: string, p: { name?: string; date?: string; budget?: number; status?: string }) =>
  api<{ event: EventItem }>(`/api/events/${id}`, { method: "PATCH", body: JSON.stringify(p) });
export const fetchReceivables = () => get<{ receivables: Receivable[] }>("/api/receivables");
export const createReceivable = (r: { who: string; amount: number; expected_date?: string }) =>
  post<{ receivable: Receivable }>("/api/receivables", r);
export const deleteReceivable = (id: string) => api(`/api/receivables/${id}`, { method: "DELETE" });
export const settleReceivable = (id: string, amount?: number) =>
  post<{ receivable: Receivable }>(`/api/receivables/${id}/settle`, amount == null ? {} : { amount });
export interface Person { id: string; name: string; relation: string | null; birth_month: number; birth_day: number; budget: number; next: string }
export const fetchPeople = () => get<{ people: Person[] }>("/api/people");
export const addPerson = (p: { name: string; relation?: string; birthday: string /* "MM-DD" */; budget: number }) => post<{ person: Person }>("/api/people", p);
export const updatePerson = (id: string, p: { name?: string; relation?: string; birthday?: string; budget?: number }) => api<{ person: Person }>(`/api/people/${id}`, { method: "PATCH", body: JSON.stringify(p) });
export const deletePerson = (id: string) => api(`/api/people/${id}`, { method: "DELETE" });
export interface PendingAction { id: string; tool_name: string; args: Record<string, unknown>; source: string; created_at: string }
export const fetchPendingActions = () => get<{ actions: PendingAction[] }>("/api/actions");

export interface RewindSide { safe_to_spend: number; end_balance: number; risk_date: string | null; shortfall_date: string | null; allowance_today: number }
export interface Rewind { count: number; amount: number; transactions: { id: string; amount: number; type: string; category: string; note: string | null; occurred_on: string }[]; actual: RewindSide; rewound: RewindSide; extra_days_covered: number }
export const fetchRewind = (q: { keyword?: string; category?: string; transaction_id?: string; days?: number }) => {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  return get<Rewind>(`/api/rewind?${params.toString()}`);
};

export const simulateBankAlert = (sample: number) => post<{ status: string; action?: PendingAction }>("/api/ingest/notification", { sample });

export interface CalendarPeriod { id?: string; kind: "term" | "break" | "exam" | "holiday"; label: string; start_date: string; end_date: string }
export const fetchCalendar = () => get<{ periods: CalendarPeriod[] }>("/api/calendar");
export const parseCalendar = (input: { text?: string; image?: string }) => post<{ periods: CalendarPeriod[] }>("/api/calendar/parse", input);
export const saveCalendarPeriod = (p: CalendarPeriod) => post<{ periods: CalendarPeriod[] }>("/api/calendar", p);
export const saveCalendarPeriods = (periods: CalendarPeriod[]) => post<{ periods: CalendarPeriod[] }>("/api/calendar", { periods });
export const deleteCalendarPeriod = (id: string) => api(`/api/calendar/${id}`, { method: "DELETE" });
