import { isIsoDate } from "./dates";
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
