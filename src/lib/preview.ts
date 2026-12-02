"use client";

// Preview mode: deterministic sample data used only when Supabase env vars
// are absent, so the UI can be demonstrated locally. Every screen labels it.
// No network calls are made in this mode.

import type { StateResponse, ChatResponse, WhatIfResponse } from "./client";
import { todayMY } from "./time";

// Sample dates are Malaysian calendar dates, matching the backend's "today".
const today = todayMY();
const plus = (n: number) => {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return todayMY(d);
};
const T = today;

export function previewState(): StateResponse {
  const days: StateResponse["lifeline"]["days"] = [];
  let bal = 450;
  for (let i = 0; i < 14; i++) {
    if (i === 6) bal += 500; // PTPTN
    if (i === 3) bal -= 150; // KL trip event reserve
    bal -= 25;
    days.push({ day: new Date(`${plus(i)}T00:00:00`).toLocaleDateString("en-US", { weekday: "short" }), date: plus(i), balance: Math.max(bal, 0) });
  }
  return {
    today: T,
    profile: {
      display_name: "Kai Li",
      language: "mixed",
      balance: 450,
      daily_essential: 25,
      emergency_reserve: 100,
      next_income_date: plus(6),
      next_income: 500,
    },
    lifeline: {
      safe_to_spend: 62.5,
      end_balance: 112.5,
      min_balance: 0,
      risk_date: plus(12),
      shortfall_date: null,
      horizon_days: 14,
      horizon_estimated: false,
      days,
    },
    events: [
      { id: "ev1", name: "KL competition trip", date: plus(3), budget: 150, paid: 0, status: "planned" },
      { id: "ev2", name: "Textbook — Statistics", date: plus(9), budget: 60, paid: 60, status: "planned" },
    ],
    receivables: [{ id: "rc1", who: "Ali", amount: 80, received: 0, expected_date: plus(4), status: "pending" }],
    transactions: [
      { id: "tx1", type: "expense", amount: 8, category: "food", note: "Lunch at cafe", occurred_on: T, source: "manual", event_id: null, created_at: `${T}T09:12:00Z` },
      { id: "tx2", type: "expense", amount: 15, category: "transport", note: "Grab home", occurred_on: plus(-1), source: "manual", event_id: null, created_at: `${plus(-1)}T21:00:00Z` },
      { id: "tx3", type: "income", amount: 500, category: "allowance", note: "Monthly allowance", occurred_on: plus(-6), source: "manual", event_id: null, created_at: `${plus(-6)}T10:00:00Z` },
      { id: "tx4", type: "expense", amount: 60, category: "study", note: "Textbook deposit", occurred_on: plus(-6), source: "manual", event_id: "ev2", created_at: `${plus(-6)}T10:05:00Z` },
    ],
    today_budget: {
      date: T,
      day_type: "class_weekday",
      allowance: 21.71,
      spent: 6.5,
      left: 15.21,
      usual_spend: 22.47,
      status: "tight",
      days_to_income: 10,
      horizon_estimated: false,
      safe_to_spend: 7.63,
      risk_date: null,
      shortfall_date: null,
      notification: {
        title: "RM15.21 left for today",
        body: "Spent RM6.50 of RM21.71 · 10 days to next income",
      },
    },
    birthdays: [
      { id: "birthday:p-mum", name: "Mum birthday", date: plus(7), budget: 50, paid: 0, status: "planned", kind: "birthday" },
    ],
    holidays: [{ date: plus(23), name: "Christmas Day" }],
    habits: {
      observed_days: 14,
      one_offs: 0,
      by_type: {
        class_weekday: { daily: 22.47, observed_days: 10, spent: 207 },
        class_weekend: { daily: 28.36, observed_days: 4, spent: 137 },
      },
      by_category: [{ category: "food", daily: 24.57 }],
    },
  };
}

export function previewChat(message: string): ChatResponse {
  const m = message.toLowerCase();
  if (m.includes("what if") || m.includes("如果") || m.includes("买")) {
    const amount = Number(message.match(/(\d+)/)?.[1] ?? 100);
    const base = previewState().lifeline;
    const simDays = base.days.map((d, i) => ({ ...d, balance: Math.max(d.balance - amount, 0) }));
    return {
      reply: `If you spend RM${amount} now, your safe-to-spend drops to about RM${Math.max(base.safe_to_spend - amount, 0).toFixed(2)}. If Ali repays on time it recovers a little sooner.`,
      actions: [],
      simulation: {
        baseline: base,
        simulated: { ...base, days: simDays, safe_to_spend: Math.max(base.safe_to_spend - amount, 0), end_balance: Math.max(base.end_balance - amount, 0) },
        alternative: base,
        delta_end_balance: -amount,
      },
    };
  }
  if (m.includes("还") || m.includes("pay") || m.includes("paid me")) {
    return {
      reply: "Got it — Ali paid you back RM80?",
      actions: [
        { id: "preview-settle", tool_name: "settle_receivable", args: { who: "Ali", amount: "80", receivable_id: "rc1" }, possible_duplicate: false },
      ],
      preview: { safe_to_spend_before: 62.5, safe_to_spend_after: 142.5 },
    };
  }
  if (m.includes("spent") || m.includes("花") || m.includes("rm8") || m.includes("rm")) {
    const amount = Number(message.match(/(\d+)/)?.[1] ?? 8);
    return {
      reply: "Noted — I've prepared this record. Confirm to save it.",
      actions: [
        { id: "preview-tx", tool_name: "record_transaction", args: { type: "expense", amount: String(amount), category: "food", note: message.slice(0, 40), date: T }, possible_duplicate: false },
      ],
      preview: { safe_to_spend_before: 62.5, safe_to_spend_after: 62.5 - amount },
    };
  }
  if (m.includes("trip") || m.includes("比赛") || m.includes("kl") || m.includes("travel")) {
    return {
      reply: "Plan noted. I'll reserve the unpaid part only.",
      actions: [
        { id: "preview-event", tool_name: "create_event", args: { name: "KL trip", date: plus(7), budget: "150", paid: "0" }, possible_duplicate: false },
      ],
      preview: { safe_to_spend_before: 62.5, safe_to_spend_after: 12.5 },
    };
  }
  return {
    reply: "I can record spending, plan events, track money owed to you, or run a what-if. Try: “I spent RM8 on lunch.”",
    actions: [],
  };
}

export function previewWhatIf(extra: number, onTime: boolean): WhatIfResponse {
  const base = previewState().lifeline;
  const simDays = base.days.map((d) => ({ ...d, balance: Math.max(d.balance - extra, 0) }));
  const onTimeDays = base.days.map((d, i) =>
    i >= 4 ? { ...d, balance: d.balance - extra + 80 } : { ...d, balance: Math.max(d.balance - extra, 0) },
  );
  return {
    baseline: base,
    simulated: onTime
      ? { ...base, days: onTimeDays, safe_to_spend: Math.max(base.safe_to_spend - extra + 80, 0) }
      : { ...base, days: simDays, safe_to_spend: Math.max(base.safe_to_spend - extra, 0), end_balance: Math.max(base.end_balance - extra, 0) },
    delta_end_balance: onTime ? 80 - extra : -extra,
  };
}
