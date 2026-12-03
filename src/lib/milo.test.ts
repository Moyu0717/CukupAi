import { describe, expect, it } from "vitest";
import type { Snapshot } from "./data";
import { runLifeline } from "./data";
import { applyToSnapshot, propose, proposeDeleteTransaction, resolveEventId, systemPrompt, PERSONAS } from "./milo";
import type { TransactionRow } from "./data";

const tx = (id: string, type: "expense" | "income", amount_sen: number, note: string | null, occurred_on: string): TransactionRow => ({
  id, type, amount_sen, category: "food", note, occurred_on, source: "chat", event_id: null,
  created_at: "2026-12-03T00:00:00Z",
});

const snap = (): Snapshot => ({
  today: "2026-12-01",
  profile: {
    user_id: "u", display_name: "Ali", language: "mixed", balance_sen: 45000, daily_essential_sen: 2500,
    emergency_reserve_sen: 0, next_income_date: "2026-12-11", next_income_sen: 50000,
  },
  events: [{ id: "e1", name: "KL Hackathon", date: "2026-12-06", budget_sen: 15000, paid_sen: 0, status: "planned" }],
  receivables: [{ id: "r1", who: "Ali", amount_sen: 8000, received_sen: 0, expected_date: "2026-12-05", status: "pending" }],
  recentTxs: [
    tx("t1", "expense", 1250, "lunch", "2026-12-01"),
    tx("t2", "expense", 5000, "bubble tea", "2026-11-30"),
    tx("t3", "income", 50000, "allowance", "2026-11-25"),
  ],
});

describe("Milo proposals", () => {
  it("KL event preview: safe to spend RM225 -> RM75 (income credited on horizon day)", () => {
    const s = snap();
    s.events = []; // the shared snapshot already plans this event
    const p = propose(s, "create_event", { name: "KL Hackathon", date: "2026-12-06", budget: 150 });
    expect("ask" in p).toBe(false);
    const before = runLifeline(s).safe_to_spend_sen;
    const after = runLifeline(applyToSnapshot(s, [p as never])).safe_to_spend_sen;
    expect([before, after]).toEqual([22500, 7500]);
  });

  it("settle matches the pending receivable by name and caps at outstanding", () => {
    const p = propose(snap(), "settle_receivable", { who: "ali", amount: 100 });
    expect(p).toEqual({ tool: "settle_receivable", args: { receivable_id: "r1", who: "Ali", amount_sen: 8000 } });
  });

  it("asks instead of guessing when the person is unknown", () => {
    expect("ask" in propose(snap(), "settle_receivable", { who: "Mei", amount: 10 })).toBe(true);
  });

  it("asks when the model sends a bad amount", () => {
    expect("ask" in propose(snap(), "record_transaction", { type: "expense", amount: -8, category: "food" })).toBe(true);
  });

  it("a new receivable does not change cash", () => {
    const s = snap();
    const p = propose(s, "create_receivable", { who: "Mei", amount: 30 });
    expect(runLifeline(applyToSnapshot(s, [p as never])).safe_to_spend_sen).toBe(runLifeline(s).safe_to_spend_sen);
  });
});

describe("Milo D7 tools", () => {
  it("delete_transaction 'last' resolves to the most recent transaction", () => {
    const p = proposeDeleteTransaction(snap(), { id: "last" });
    expect(p).toEqual({ tool: "delete_transaction", args: { transaction_id: "t1", label: `expense RM12.5 food "lunch" on 2026-12-01` } });
  });

  it("delete_transaction by id, and unknown ids ask instead", () => {
    expect(proposeDeleteTransaction(snap(), { id: "t3" })).toEqual({
      tool: "delete_transaction", args: { transaction_id: "t3", label: `income RM500 food "allowance" on 2026-11-25` },
    });
    expect("ask" in proposeDeleteTransaction(snap(), { id: "00000000-0000-0000-0000-000000000000" })).toBe(true);
    expect("ask" in proposeDeleteTransaction(snap(), { id: "not an id" })).toBe(true);
  });

  it("deleting the last expense puts the money back into the preview", () => {
    const s = snap();
    const p = proposeDeleteTransaction(s, { id: "t1" }) as { tool: "delete_transaction"; args: { transaction_id: string } };
    const after = applyToSnapshot(s, [p as never]);
    expect(after.profile.balance_sen).toBe(45000 + 1250);
  });

  it("cancel_event matches a plan by name (case-insensitive) and frees its reservation", () => {
    const s = snap();
    const before = runLifeline(s).safe_to_spend_sen;
    const p = propose(s, "cancel_event", { name: "kl hackathon" });
    expect(p).toEqual({ tool: "cancel_event", args: { event_id: "e1", name: "KL Hackathon" } });
    expect(runLifeline(applyToSnapshot(s, [p as never])).safe_to_spend_sen).toBe(before + 15000);
  });

  it("cancel_event with an unknown name asks", () => {
    expect("ask" in propose(snap(), "cancel_event", { name: "Penang trip" })).toBe(true);
  });

  it("add_yearly_item defaults to relation custom and goes to people", () => {
    const p = propose(snap(), "add_yearly_item", { name: "Spotify", month: 5, day: 12, budget: 120 });
    expect(p).toEqual({ tool: "add_yearly_item", args: { name: "Spotify", relation: null, birth_month: 5, birth_day: 12, budget_sen: 12000 } });
  });

  it("delete_receivable matches by who and removes the reminder", () => {
    const s = snap();
    const p = propose(s, "delete_receivable", { who: "ali" });
    expect(p).toEqual({ tool: "delete_receivable", args: { receivable_id: "r1", who: "Ali" } });
    expect(applyToSnapshot(s, [p as never]).receivables).toHaveLength(0);
  });

  it("delete_receivable with an unknown name asks", () => {
    expect("ask" in propose(snap(), "delete_receivable", { who: "Mei" })).toBe(true);
  });
});

describe("7a: event_name on record_transaction", () => {
  it("resolves to the closest planned event, case-insensitive", () => {
    expect(resolveEventId(snap(), "KL Hackathon")).toBe("e1");
    expect(resolveEventId(snap(), "kl hack")).toBe("e1");
    expect(resolveEventId(snap(), "  ")).toBeNull();
  });

  it("no match means no event", () => {
    expect(resolveEventId(snap(), "Penang trip")).toBeNull();
    expect(resolveEventId(snap(), undefined)).toBeNull();
  });

  it("prefers the shortest event name among prefix matches", () => {
    const s = snap();
    s.events.push({ id: "e2", name: "KL Hackathon finals", date: "2026-12-13", budget_sen: 2000, paid_sen: 0, status: "planned" });
    expect(resolveEventId(s, "kl")).toBe("e1");
  });
});

describe("E9: persona", () => {
  it("adds exactly one tone line for a known persona, none otherwise", () => {
    const s = snap();
    expect(systemPrompt(s, "gentle")).toContain("Tone: gentle");
    expect(systemPrompt(s, "sassy")).toContain("Tone: sassy");
    expect(systemPrompt(s, "coach")).toContain("Tone: a supportive coach");
    // the template always reserves the (empty) tone line, so line counts stay equal
    expect(systemPrompt(s, "gentle").split("\n").length).toBe(systemPrompt(s).split("\n").length);
    expect(systemPrompt(s, undefined)).not.toContain("Tone:");
    expect(systemPrompt(s)).not.toContain("Tone:");
  });
});

import { detectLang } from "./lang";
describe("language of fixed replies (ILMUcode #14)", () => {
  it("detects zh / ms / en and asks in that language", () => {
    expect([detectLang("我今天吃饭花了8块"), detectLang("Saya beli nasi lemak RM5"), detectLang("Lunch RM8")]).toEqual(["zh", "ms", "en"]);
    const p = propose(snap(), "settle_receivable", { who: "Mei", amount: 10 }, "ms");
    expect("ask" in p && p.ask.startsWith("Saya tak jumpa")).toBe(true);
  });
});
