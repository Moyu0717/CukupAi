import { describe, expect, it } from "vitest";
import type { Snapshot } from "./data";
import { runLifeline } from "./data";
import { applyToSnapshot, describeAction, destructiveFallback, propose, proposeDeleteTransaction, resolveEventId, systemPrompt, PERSONAS } from "./milo";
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

  it("record_transaction defaults a missing type to expense", () => {
    const p = propose(snap(), "record_transaction", { amount: 15, category: "food", description: "lunch" }) as {
      tool: "record_transaction"; args: { type: string };
    };
    expect("ask" in p).toBe(false);
    expect(p.args.type).toBe("expense");
  });

  it("record_transaction maps 'Income' (any case) to income", () => {
    const p = propose(snap(), "record_transaction", { type: "Income", amount: 50, category: "other" }) as {
      tool: "record_transaction"; args: { type: string };
    };
    expect(p.args.type).toBe("income");
  });
});

describe("Milo D7 tools", () => {
  it("delete_transaction 'last' resolves to the most recent transaction", () => {
    const p = proposeDeleteTransaction(snap(), { id: "last" });
    expect(p).toEqual({
      tool: "delete_transaction",
      args: { transaction_id: "t1", label: `expense RM12.5 food "lunch" on 2026-12-01`, note: "lunch", amount_sen: 1250 },
    });
  });

  it("delete_transaction by id, and unknown ids ask instead", () => {
    expect(proposeDeleteTransaction(snap(), { id: "t3" })).toEqual({
      tool: "delete_transaction",
      args: { transaction_id: "t3", label: `income RM500 food "allowance" on 2026-11-25`, note: "allowance", amount_sen: 50000 },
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

  it("add_yearly_item strips a trailing \"(’s) birthday\" from the model's name", () => {
    const p = propose(snap(), "add_yearly_item", { name: "Mum's birthday", month: 3, day: 5, budget: 100 });
    expect(p).toEqual({ tool: "add_yearly_item", args: { name: "Mum", relation: null, birth_month: 3, birth_day: 5, budget_sen: 10000 } });
    expect(propose(snap(), "add_yearly_item", { name: "Dad Birthday", month: 6, day: 1, budget: 30 })).toMatchObject({ args: { name: "Dad" } });
    // a name that just contains the word stays intact
    expect(propose(snap(), "add_yearly_item", { name: "Birthday sale", month: 6, day: 1, budget: 30 })).toMatchObject({ args: { name: "Birthday sale" } });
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

describe("confirm-card args (describeAction)", () => {
  it("record_transaction linked to an event shows a plain `plan` key with the event name", () => {
    const s = snap();
    const p = propose(s, "record_transaction", { type: "expense", amount: 150, category: "transport", event_id: "e1" }) as {
      tool: "record_transaction";
    };
    expect(describeAction(p as never, s)).toMatchObject({ amount: 150, plan: "KL Hackathon", event_id: "e1" });
  });

  it("record_transaction without an event shows plan: null, and no snapshot is fine", () => {
    const p = propose(snap(), "record_transaction", { type: "expense", amount: 12.5, category: "food" }) as { tool: "record_transaction" };
    expect(describeAction(p as never, snap())).toMatchObject({ amount: 12.5, plan: null, event_id: null });
    expect(describeAction(p as never)).toMatchObject({ plan: null });
  });

  it("add_yearly_item returns the mobile card's keys (birth_month, birth_day, budget_sen) plus the web ones", () => {
    const p = propose(snap(), "add_yearly_item", { name: "Mum", relation: "parent", month: 3, day: 5, budget: 100 });
    expect(describeAction(p as never)).toEqual({
      name: "Mum", relation: "parent", month: 3, day: 5, budget: 100, birth_month: 3, birth_day: 5, budget_sen: 10000,
    });
  });
});

describe("destructive replies name the item (D7 review #4)", () => {
  it("a generic reply is replaced with one that names the transaction", () => {
    const p = proposeDeleteTransaction(snap(), { id: "t1" }) as { tool: "delete_transaction"; args: { label: string } };
    expect(destructiveFallback("Here you go, please confirm.", [p as never], "en")).toBe(
      'Delete this entry? expense RM12.5 food "lunch" on 2026-12-01',
    );
    // a reply that already describes the item is kept
    const good = 'Deleting your lunch (RM12.5) from today.';
    expect(destructiveFallback(good, [p as never], "en")).toBe(good);
  });

  it("cancel_event and delete_receivable get naming fallbacks too", () => {
    const cancel = propose(snap(), "cancel_event", { name: "KL Hackathon" }) as { tool: "cancel_event"; args: { name: string } };
    expect(destructiveFallback("Here you go, please confirm.", [cancel as never], "en")).toBe('Cancel the plan "KL Hackathon"?');
    const del = propose(snap(), "delete_receivable", { who: "Ali" }) as { tool: "delete_receivable"; args: { who: string } };
    expect(destructiveFallback("Done, please confirm.", [del as never], "en")).toBe('Delete the pending money from "Ali"?');
    // non-destructive proposals never trigger the fallback
    const rec = propose(snap(), "record_transaction", { type: "expense", amount: 5, category: "food" });
    expect(destructiveFallback("Here you go, please confirm.", [rec as never], "en")).toBe("Here you go, please confirm.");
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
