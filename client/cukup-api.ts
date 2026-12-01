// Typed client for the CukupAI backend. Framework-free: copy this file into the
// frontend (Next.js or Vite) and use it with supabase-js for the token.
//
//   const api = createCukupApi({
//     baseUrl: "https://cukup-ai.vercel.app",          // "" when the frontend is in this same Next.js app
//     getToken: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
//   });
//   const state = await api.state();
//
// All amounts are RM (numbers with up to 2 decimals). Dates are "YYYY-MM-DD" in Malaysia time.

export interface LifelineDay { day: number; date: string; balance: number }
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
}
export type EventStatus = "planned" | "cancelled" | "completed";
export interface LifeEvent { id: string; name: string; date: string; budget: number; paid: number; status: EventStatus }
export interface Receivable { id: string; who: string; amount: number; received: number; expected_date: string | null; status: "pending" | "settled" }
export interface Transaction {
  id: string; type: "expense" | "income"; amount: number; category: string; note: string | null;
  occurred_on: string; source: "voice" | "chat" | "manual"; event_id: string | null; created_at: string;
}
export interface AppState {
  today: string;
  profile: Profile;
  lifeline: Lifeline;
  events: LifeEvent[];       // planned, next 14 days
  receivables: Receivable[]; // pending only
  transactions: Transaction[]; // latest 20
}
export interface WhatIf {
  baseline: Lifeline;
  simulated: Lifeline;
  alternative?: Lifeline | null; // chat only: same purchase with the opposite repayment assumption
  delta_end_balance: number;
}
export type ToolName = "record_transaction" | "create_event" | "create_receivable" | "settle_receivable";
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
    onboarding: (p: { balance: number; daily_essential: number; next_income_date: string; emergency_reserve?: number; next_income?: number; display_name?: string; language?: string }) =>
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
    chat: (message: string, history: ChatTurn[] = []) => req<ChatReply>("POST", "/api/chat", { message, history }),
    confirm: (actionId: string) => req<AppState>("POST", `/api/actions/${actionId}/confirm`),
    reject: (actionId: string) => req<{ ok: true }>("POST", `/api/actions/${actionId}/reject`),
    transcribe: (audio: Blob, filename = "speech.webm") => {
      const form = new FormData();
      form.append("audio", audio, filename);
      return req<{ text: string; provider: string }>("POST", "/api/transcribe", form, true);
    },

    // Records. addTransaction throws ApiError with code "possible_duplicate" (409) -> ask, then resend with force: true
    transactions: (limit = 50) => req<{ transactions: Transaction[] }>("GET", `/api/transactions?limit=${limit}`),
    addTransaction: (t: { type: "expense" | "income"; amount: number; category: string; note?: string; occurred_on?: string; event_id?: string; force?: boolean }) =>
      req<{ transaction: Transaction }>("POST", "/api/transactions", t),
    deleteTransaction: (id: string) => req<{ ok: true }>("DELETE", `/api/transactions/${id}`),

    // Planner
    events: () => req<{ events: LifeEvent[] }>("GET", "/api/events"),
    addEvent: (e: { name: string; date: string; budget: number; paid?: number }) => req<{ event: LifeEvent }>("POST", "/api/events", e),
    updateEvent: (id: string, patch: { name?: string; date?: string; budget?: number; status?: EventStatus }) =>
      req<{ event: LifeEvent }>("PATCH", `/api/events/${id}`, patch),

    // Pending money
    receivables: () => req<{ receivables: Receivable[] }>("GET", "/api/receivables"),
    addReceivable: (r: { who: string; amount: number; expected_date?: string }) => req<{ receivable: Receivable }>("POST", "/api/receivables", r),
    settleReceivable: (id: string, amount?: number) => req<{ receivable: Receivable }>("POST", `/api/receivables/${id}/settle`, amount == null ? {} : { amount }),

    // Account
    deleteMyData: () => req<{ ok: true }>("DELETE", "/api/me"),
    resetDemo: () => req<AppState>("POST", "/api/demo/reset"),
  };
}

export type CukupApi = ReturnType<typeof createCukupApi>;
