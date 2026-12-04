// Typed client for the CukupAI backend. Framework-free: copy this file into the
// frontend (Expo / React Native, Next.js or Vite) and use it with supabase-js for the token.
//
//   const api = createCukupApi({
//     baseUrl: "https://cukup-ai.vercel.app",          // "" when the frontend is in this same Next.js app
//     getToken: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
//   });
//   const state = await api.state();
//
// All amounts are RM (numbers with up to 2 decimals). Dates are "YYYY-MM-DD" in Malaysia time.

export interface LifelineDay { day: number; date: string; balance: number; spend: number }
export interface Lifeline {
  safe_to_spend: number;
  end_balance: number;
  min_balance: number;
  risk_date: string | null;
  shortfall_date: string | null;
  horizon_days: number;
  horizon_estimated: boolean;
  days: LifelineDay[];
}
export interface Profile {
  display_name: string | null;
  language: string | null;
  balance: number;
  daily_essential: number;
  emergency_reserve: number;
  next_income_date: string | null;
  next_income: number | null;
  country: string;                 // "MY"
  state_code: string | null;       // JHR KDH KTN KUL LBN MLK NSN PHG PNG PRK PLS PJY SBH SWK SGR TRG
  break_daily: number | null;      // usual daily spend during sem break (estimate)
  auto_record_notifications: boolean;
  income_cadence: "monthly" | "semester" | "none" | null; // semester = PTPTN-style: next income = next term start
}
export type EventStatus = "planned" | "cancelled" | "completed";
export interface LifeEvent { id: string; name: string; date: string; budget: number; paid: number; status: EventStatus }
export interface Receivable { id: string; who: string; amount: number; received: number; expected_date: string | null; status: "pending" | "settled" }
export interface Transaction {
  id: string; type: "expense" | "income"; amount: number; category: string; note: string | null;
  occurred_on: string; source: "voice" | "chat" | "manual" | "notification"; event_id: string | null; created_at: string;
}
export interface AppState {
  today: string;
  profile: Profile;
  lifeline: Lifeline;
  events: LifeEvent[];       // planned, next 14 days
  receivables: Receivable[]; // pending only
  transactions: Transaction[]; // latest 20
  today_budget: TodayBudget;
  habits: Habits;
  birthdays: (LifeEvent & { kind: "birthday" })[]; // next 14 days
  holidays: Holiday[];                              // next 14 days
}
export type DayType = "class_weekday" | "class_weekend" | "break" | "holiday" | "ramadan";
/** For the home screen, widget, ongoing notification and lock screen. */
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
export interface Holiday { date: string; name: string }
export interface CalendarPeriod { id?: string; kind: "term" | "break" | "exam" | "holiday"; label: string | null; start_date: string; end_date: string }
export interface Person { id: string; name: string; relation: string | null; birth_month: number; birth_day: number; budget: number; next: string }
export interface RewindSide { safe_to_spend: number; end_balance: number; risk_date: string | null; shortfall_date: string | null; allowance_today: number }
export interface Rewind {
  count: number;
  amount: number;
  transactions: { id: string; amount: number; type: string; category: string; note: string | null; occurred_on: string }[];
  actual: RewindSide;
  rewound: RewindSide;   // as if those purchases never happened
  extra_days_covered: number;
}
export interface IngestResult {
  status: "proposed" | "recorded" | "ignored" | "duplicate";
  via?: "rules" | "ai";
  reason?: string;
  action?: ProposedAction;
  transaction_id?: string;
}
export interface PendingAction { id: string; tool_name: ToolName; args: Record<string, unknown>; source: string; created_at: string }
export interface WhatIf {
  baseline: Lifeline;
  simulated: Lifeline;
  alternative?: Lifeline | null; // chat only: same purchase with the opposite repayment assumption
  delta_end_balance: number;
}
export type ToolName = "record_transaction" | "create_event" | "create_receivable" | "settle_receivable" | "delete_transaction" | "cancel_event" | "add_yearly_item" | "delete_receivable";
export interface ProposedAction {
  id: string;
  tool_name: ToolName;
  args: Record<string, unknown>; // already in RM, ready to show on the confirm card
  possible_duplicate: boolean;
}
export interface ChatReply {
  reply: string;
  actions: ProposedAction[];   // show one confirm card per action
  preview?: { safe_to_spend_before: number; safe_to_spend_after: number };
  simulation: WhatIf | null;   // show the two-line chart when present
  rewind?: Rewind;             // present when the user asked "what if I hadn't bought..."
}
export interface ChatTurn { role: "user" | "assistant"; content: string }
export const CATEGORIES = ["food", "transport", "rent", "bills", "shopping", "entertainment", "education", "allowance", "salary", "other"] as const;

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string, public body?: unknown) {
    super(message);
  }
}

export function createCukupApi(opts: { baseUrl?: string; getToken: () => Promise<string | null> }) {
  const base = (opts.baseUrl ?? "").replace(/\/$/, "");

  async function req<T>(method: string, path: string, body?: unknown, isForm = false): Promise<T> {
    const token = await opts.getToken();
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";
    const res = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(res.status, data?.error ?? res.statusText, data?.code, data);
    return data as T;
  }

  return {
    // Home
    state: () => req<AppState>("GET", "/api/state"),
    onboarding: (p: { balance: number; daily_essential: number; next_income_date?: string | null; emergency_reserve?: number; next_income?: number; income_min?: number | null; income_max?: number | null; display_name?: string; language?: string }) =>
      req<AppState>("POST", "/api/onboarding", p),

    // What-if (never writes). overrides: { [eventId]: newBudgetRM }
    whatIf: (p: { extra?: number; onTime?: boolean; overrides?: Record<string, number> }) => {
      const q = new URLSearchParams();
      if (p.extra) q.set("extra", String(p.extra));
      q.set("onTime", p.onTime ? "1" : "0");
      for (const [id, v] of Object.entries(p.overrides ?? {})) q.set(`override_${id}`, String(v));
      return req<WhatIf>("GET", `/api/lifeline?${q}`);
    },

    // Milo
    chat: (message: string, history: ChatTurn[] = [], persona?: "gentle" | "sassy" | "coach") => req<ChatReply>("POST", "/api/chat", persona ? { message, history, persona } : { message, history }),
    confirm: (actionId: string) => req<AppState>("POST", `/api/actions/${actionId}/confirm`),
    reject: (actionId: string) => req<{ ok: true }>("POST", `/api/actions/${actionId}/reject`),
    transcribe: (audio: Blob, filename = "speech.webm") => {
      const form = new FormData();
      form.append("audio", audio, filename);
      return req<{ text: string; provider: string }>("POST", "/api/transcribe", form, true);
    },

    // Records. addTransaction throws ApiError with code "possible_duplicate" (409) -> ask, then resend with force: true
    transactions: (limit = 50) => req<{ transactions: Transaction[] }>("GET", `/api/transactions?limit=${limit}`),
    transactionsForMonth: (month: string) => req<{ transactions: Transaction[] }>("GET", `/api/transactions?month=${month}`),
    addTransaction: (t: { type: "expense" | "income"; amount: number; category: string; note?: string; occurred_on?: string; event_id?: string; force?: boolean }) =>
      req<{ transaction: Transaction }>("POST", "/api/transactions", t),
    deleteTransaction: (id: string) => req<{ ok: true }>("DELETE", `/api/transactions/${id}`),
    updateTransaction: (id: string, p: { amount?: number; category?: string; note?: string | null; occurred_on?: string; type?: "expense" | "income"; event_id?: string | null }) =>
      req<{ transaction: Transaction }>("PATCH", `/api/transactions/${id}`, p),

    // Planner
    events: () => req<{ events: LifeEvent[] }>("GET", "/api/events"),
    addEvent: (e: { name: string; date: string; budget: number; paid?: number }) => req<{ event: LifeEvent }>("POST", "/api/events", e),
    updateEvent: (id: string, patch: { name?: string; date?: string; budget?: number; status?: EventStatus }) =>
      req<{ event: LifeEvent }>("PATCH", `/api/events/${id}`, patch),

    // Pending money
    receivables: () => req<{ receivables: Receivable[] }>("GET", "/api/receivables"),
    addReceivable: (r: { who: string; amount: number; expected_date?: string }) => req<{ receivable: Receivable }>("POST", "/api/receivables", r),
    settleReceivable: (id: string, amount?: number) => req<{ receivable: Receivable }>("POST", `/api/receivables/${id}/settle`, amount == null ? {} : { amount }),

    // v2: lifeline extras
    today: () => req<TodayBudget>("GET", "/api/today"),
    habits: () => req<Habits>("GET", "/api/habits"),
    updateProfile: (p: Partial<{ display_name: string; language: string; country: string; state_code: string | null; daily_essential: number; break_daily: number | null; emergency_reserve: number; next_income_date: string | null; next_income: number | null; auto_record_notifications: boolean; income_cadence: "monthly" | "semester" | "none" | null; balance: number }>) =>
      req<AppState>("PATCH", "/api/profile", p),
    holidays: (from?: string, to?: string) => req<{ country: string; state_code: string | null; holidays: Holiday[]; source: string | null }>("GET", `/api/holidays?${new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) })}`),
    calendar: () => req<{ periods: CalendarPeriod[] }>("GET", "/api/calendar"),
    addCalendar: (periods: CalendarPeriod[]) => req<{ periods: CalendarPeriod[] }>("POST", "/api/calendar", { periods }),
    deleteCalendar: (id: string) => req<{ ok: true }>("DELETE", `/api/calendar/${id}`),
    parseCalendar: (input: { text?: string; image?: string }) => req<{ periods: CalendarPeriod[]; saved: false }>("POST", "/api/calendar/parse", input),
    people: () => req<{ people: Person[] }>("GET", "/api/people"),
    addPerson: (p: { name: string; relation?: string; birthday: string /* MM-DD */; budget: number }) => req<{ person: Person }>("POST", "/api/people", p),
    deletePerson: (id: string) => req<{ ok: true }>("DELETE", `/api/people/${id}`),
    updatePerson: (id: string, p: { name?: string; relation?: string; birthday?: string; budget?: number }) => req<{ person: Person }>("PATCH", `/api/people/${id}`, p),
    deleteReceivable: (id: string) => req<{ ok: true }>("DELETE", `/api/receivables/${id}`),
    rewind: (q: { transaction_id?: string; category?: string; keyword?: string; days?: number }) =>
      req<Rewind>("GET", `/api/rewind?${new URLSearchParams(Object.entries(q).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]))}`),
    ingestNotification: (n: { package: string; title?: string; text?: string; posted_at?: number }) => req<IngestResult>("POST", "/api/ingest/notification", n),
    simulateNotification: (sample = 0) => req<IngestResult>("POST", "/api/ingest/notification", { sample }),
    pendingActions: () => req<{ actions: PendingAction[] }>("GET", "/api/actions"),

    // Auth (no sign-in needed)
    forgotPassword: (email: string) => req<{ ok: boolean }>("POST", "/api/auth/forgot-password", { email }),

    // Account
    deleteMyData: () => req<{ ok: true }>("DELETE", "/api/me"),
    resetDemo: () => req<AppState>("POST", "/api/demo/reset"),
  };
}

export type CukupApi = ReturnType<typeof createCukupApi>;
