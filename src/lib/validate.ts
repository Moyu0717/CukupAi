import { isIsoDate, normalizeDate } from "./dates";
import { ApiError } from "./http";
import { toSen } from "./money";
import { todayMY } from "./time";

// Turn untrusted input (from the frontend or from the LLM) into checked, sen-based args.

export const CATEGORIES = ["food", "transport", "rent", "bills", "shopping", "entertainment", "education", "allowance", "salary", "other"] as const;

export interface TransactionArgs {
  type: "expense" | "income";
  amount_sen: number;
  category: string;
  note: string | null;
  occurred_on: string;
  event_id: string | null;
}
export interface EventArgs { name: string; date: string; budget_sen: number; paid_sen: number }
export interface ReceivableArgs { who: string; amount_sen: number; expected_date: string | null }

const text = (v: unknown, field: string, max: number, required = false): string | null => {
  if (v == null || v === "") {
    if (required) throw new ApiError(400, `${field} is required`);
    return null;
  }
  if (typeof v !== "string") throw new ApiError(400, `${field} must be text`);
  const s = v.trim().slice(0, max);
  if (required && !s) throw new ApiError(400, `${field} is required`);
  return s || null;
};

const date = (v: unknown, field: string, required = false): string | null => {
  if (v == null || v === "") {
    if (required) throw new ApiError(400, `${field} is required`);
    return null;
  }
  if (!isIsoDate(v)) throw new ApiError(400, `${field} must be YYYY-MM-DD`);
  return v;
};

export function transactionArgs(b: Record<string, unknown>): TransactionArgs {
  if (b.type !== "expense" && b.type !== "income") throw new ApiError(400, "type must be expense or income");
  const category = (text(b.category, "category", 30) ?? "other").toLowerCase();
  return {
    type: b.type,
    amount_sen: toSen(b.amount, "amount"),
    category: (CATEGORIES as readonly string[]).includes(category) ? category : "other",
    note: text(b.note, "note", 200),
    occurred_on: date(b.occurred_on ?? b.date, "occurred_on") ?? todayMY(),
    event_id: text(b.event_id, "event_id", 64),
  };
}

export function eventArgs(b: Record<string, unknown>): EventArgs {
  const budget_sen = toSen(b.budget, "budget", { allowZero: true });
  const paid_sen = b.paid == null ? 0 : toSen(b.paid, "paid", { allowZero: true });
  if (paid_sen > budget_sen) throw new ApiError(400, "paid cannot be more than budget");
  return { name: text(b.name, "name", 80, true)!, date: date(b.date, "date", true)!, budget_sen, paid_sen };
}

export function receivableArgs(b: Record<string, unknown>): ReceivableArgs {
  return {
    who: text(b.who, "who", 60, true)!,
    amount_sen: toSen(b.amount, "amount"),
    expected_date: date(b.expected_date, "expected_date"),
  };
}

/** Partial update for PATCH /api/transactions/:id (C6b). Only the fields present are changed. */
export interface TransactionPatch {
  type?: "expense" | "income";
  amount_sen?: number;
  category?: string;
  note?: string | null;
  /** note was sent as null or "" — the RPC must null the column, not coalesce it away. */
  clear_note?: boolean;
  occurred_on?: string;
  event_id?: string | null;
  /** event_id was sent as null — unlink the transaction from its event. */
  clear_event?: boolean;
}
export function transactionPatch(b: Record<string, unknown>): TransactionPatch {
  if (Object.keys(b).length === 0) throw new ApiError(400, "Nothing to update");
  if (b.type !== undefined && b.type !== "expense" && b.type !== "income") throw new ApiError(400, "type must be expense or income");
  const category = b.category === undefined ? undefined : (text(b.category, "category", 30) ?? "other").toLowerCase();
  const patch: TransactionPatch = {};
  if (b.type !== undefined) patch.type = b.type;
  if (b.amount !== undefined) patch.amount_sen = toSen(b.amount, "amount");
  if (b.category !== undefined) patch.category = (CATEGORIES as readonly string[]).includes(category!) ? category : "other";
  if (b.note !== undefined) {
    patch.note = text(b.note, "note", 200);
    if (patch.note === null) patch.clear_note = true;
  }
  if (b.occurred_on !== undefined || b.date !== undefined) patch.occurred_on = date(b.occurred_on ?? b.date, "occurred_on", true)!;
  if (b.event_id !== undefined) {
    patch.event_id = text(b.event_id, "event_id", 64);
    if (patch.event_id === null) patch.clear_event = true;
  }
  return patch;
}

export function eventPatch(b: Record<string, unknown>) {
  const patch: Record<string, unknown> = {};
  if (b.name !== undefined) patch.name = text(b.name, "name", 80, true);
  if (b.date !== undefined) patch.date = date(b.date, "date", true);
  if (b.budget !== undefined) patch.budget_sen = toSen(b.budget, "budget", { allowZero: true });
  if (b.status !== undefined) {
    if (!["planned", "cancelled", "completed"].includes(b.status as string)) throw new ApiError(400, "bad status");
    patch.status = b.status;
  }
  if (Object.keys(patch).length === 0) throw new ApiError(400, "Nothing to update");
  return patch;
}

// ---- v2: calendar, birthdays, settings ----

export interface CalendarArgs { kind: "term" | "break" | "exam" | "holiday"; label: string | null; start_date: string; end_date: string }
export interface PersonArgs { name: string; relation: string | null; birth_month: number; birth_day: number; budget_sen: number }

export function calendarArgs(b: Record<string, unknown>): CalendarArgs {
  if (!["term", "break", "exam", "holiday"].includes(b.kind as string)) throw new ApiError(400, "kind must be term, break, exam or holiday");
  const start_date = date(b.start_date, "start_date", true)!;
  const end_date = date(b.end_date, "end_date", true)!;
  if (end_date < start_date) throw new ApiError(400, "end_date is before start_date");
  return { kind: b.kind as CalendarArgs["kind"], label: text(b.label, "label", 80), start_date, end_date };
}

export function personArgs(b: Record<string, unknown>): PersonArgs {
  const full = personPatch(b);
  if (full.name === undefined) throw new ApiError(400, "name is required");
  if (full.birth_month === undefined || full.birth_day === undefined) throw new ApiError(400, "birthday is required");
  return {
    name: full.name,
    relation: full.relation ?? null,
    birth_month: full.birth_month,
    birth_day: full.birth_day,
    budget_sen: full.budget_sen ?? 0,
  };
}

/** Partial update for PATCH /api/people/:id (C5). Only the fields present are changed. */
export function personPatch(b: Record<string, unknown>): {
  name?: string;
  relation?: string | null;
  birth_month?: number;
  birth_day?: number;
  budget_sen?: number;
} {
  const patch: { name?: string; relation?: string | null; birth_month?: number; birth_day?: number; budget_sen?: number } = {};
  if (b.name !== undefined) patch.name = text(b.name, "name", 60, true) ?? undefined;
  if (b.relation !== undefined) patch.relation = text(b.relation, "relation", 30);
  // Accept birthday "MM-DD" or "YYYY-MM-DD", or birth_month + birth_day
  let month: number | undefined;
  let day: number | undefined;
  if (typeof b.birthday === "string" && b.birthday.trim() !== "") {
    const m = /^(?:\d{4}-)?(\d{1,2})-(\d{1,2})$/.exec(b.birthday.trim());
    if (!m) throw new ApiError(400, "birthday must be MM-DD");
    month = Number(m[1]);
    day = Number(m[2]);
  }
  if (b.birth_month !== undefined) month = Number(b.birth_month);
  if (b.birth_day !== undefined) day = Number(b.birth_day);
  if (month !== undefined && (!Number.isInteger(month) || month < 1 || month > 12)) throw new ApiError(400, "birth month must be 1-12");
  const maxDay = month == null ? 31 : new Date(Date.UTC(2024, month, 0)).getUTCDate(); // leap year, so 29 Feb is allowed
  if (day !== undefined && (!Number.isInteger(day) || day < 1 || day > maxDay)) throw new ApiError(400, "birth day is not valid for that month");
  if (month !== undefined) patch.birth_month = month;
  if (day !== undefined) patch.birth_day = day;
  if (b.budget !== undefined) patch.budget_sen = toSen(b.budget, "budget", { allowZero: true });
  if (Object.keys(patch).length === 0) throw new ApiError(400, "Nothing to update");
  return patch;
}

const STATE_CODES = ["JHR", "KDH", "KTN", "KUL", "LBN", "MLK", "NSN", "PHG", "PNG", "PRK", "PLS", "PJY", "SBH", "SWK", "SGR", "TRG"];

/** PATCH /api/profile: settings and the onboarding numbers, any subset. */
export function profilePatch(b: Record<string, unknown>) {
  const p: Record<string, unknown> = {};
  if (b.balance !== undefined) p.balance_sen = toSen(b.balance, "balance", { allowZero: true });
  if (b.display_name !== undefined) p.display_name = text(b.display_name, "display_name", 60);
  if (b.language !== undefined) p.language = text(b.language, "language", 20) ?? "mixed";
  if (b.country !== undefined) {
    const c = String(b.country ?? "").toUpperCase();
    if (!/^[A-Z]{2}$/.test(c)) throw new ApiError(400, "country must be a 2-letter code like MY");
    p.country = c;
  }
  if (b.state_code !== undefined) {
    const s = b.state_code == null || b.state_code === "" ? null : String(b.state_code).toUpperCase();
    if (s !== null && !STATE_CODES.includes(s)) throw new ApiError(400, `state_code must be one of ${STATE_CODES.join(", ")}`);
    p.state_code = s;
  }
  if (b.daily_essential !== undefined) p.daily_essential_sen = toSen(b.daily_essential, "daily_essential", { allowZero: true });
  if (b.break_daily !== undefined) p.break_daily_sen = b.break_daily == null ? null : toSen(b.break_daily, "break_daily", { allowZero: true });
  if (b.emergency_reserve !== undefined) p.emergency_reserve_sen = toSen(b.emergency_reserve, "emergency_reserve", { allowZero: true });
  if (b.next_income_date !== undefined) {
    // lenient like /api/onboarding: 2027-1-1 or 1/1/2027 (Malaysian order) are accepted
    const normalized = normalizeDate(b.next_income_date);
    if (b.next_income_date !== null && b.next_income_date !== "" && normalized === null) {
      throw new ApiError(400, "next_income_date must be a date like YYYY-MM-DD or D/M/YYYY");
    }
    p.next_income_date = normalized;
  }
  if (b.next_income !== undefined) p.next_income_sen = b.next_income == null ? null : toSen(b.next_income, "next_income", { allowZero: true });
  if (b.income_min !== undefined || b.income_max !== undefined) {
    const min = b.income_min == null ? null : toSen(b.income_min, "income_min", { allowZero: true });
    const max = b.income_max == null ? null : toSen(b.income_max, "income_max", { allowZero: true });
    if (min != null && max != null && min > max) throw new ApiError(400, "income_min must not be greater than income_max");
    if (b.income_min !== undefined) p.income_min_sen = min;
    if (b.income_max !== undefined) p.income_max_sen = max;
  }
  if (b.auto_record_notifications !== undefined) p.auto_record_notifications = b.auto_record_notifications === true;
  if (b.income_cadence !== undefined) {
    if (b.income_cadence !== null && !["monthly", "semester", "none"].includes(b.income_cadence as string)) throw new ApiError(400, "income_cadence must be monthly, semester or none");
    p.income_cadence = b.income_cadence;
  }
  if (Object.keys(p).length === 0) throw new ApiError(400, "Nothing to update");
  p.updated_at = new Date().toISOString();
  return p;
}
