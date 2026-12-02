import { describe, expect, it } from "vitest";
import type { Snapshot } from "./data";
import { runLifeline } from "./data";
import { applyToSnapshot, propose } from "./milo";

const snap = (): Snapshot => ({
  today: "2026-12-01",
  profile: {
    user_id: "u", display_name: "Ali", language: "mixed", balance_sen: 45000, daily_essential_sen: 2500,
    emergency_reserve_sen: 0, next_income_date: "2026-12-11", next_income_sen: 50000,
  },
  events: [],
  receivables: [{ id: "r1", who: "Ali", amount_sen: 8000, received_sen: 0, expected_date: "2026-12-05", status: "pending" }],
});

describe("Milo proposals", () => {
  it("KL event preview: safe to spend RM225 -> RM75 (income credited on horizon day)", () => {
    const s = snap();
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

import { detectLang } from "./lang";
describe("language of fixed replies (ILMUcode #14)", () => {
  it("detects zh / ms / en and asks in that language", () => {
    expect([detectLang("我今天吃饭花了8块"), detectLang("Saya beli nasi lemak RM5"), detectLang("Lunch RM8")]).toEqual(["zh", "ms", "en"]);
    const p = propose(snap(), "settle_receivable", { who: "Mei", amount: 10 }, "ms");
    expect("ask" in p && p.ask.startsWith("Saya tak jumpa")).toBe(true);
  });
});
