import { describe, expect, it } from "vitest";
import { eventArgs, personArgs, personPatch, profilePatch, receivableArgs, transactionArgs, transactionPatch } from "./validate";

describe("validation", () => {
  it("converts RM to sen and normalises category", () => {
    const a = transactionArgs({ type: "expense", amount: 12.5, category: "Food", occurred_on: "2026-12-01" });
    expect(a).toMatchObject({ amount_sen: 1250, category: "food", occurred_on: "2026-12-01" });
  });
  it("rejects zero, negative and huge amounts", () => {
    expect(() => transactionArgs({ type: "expense", amount: 0 })).toThrow();
    expect(() => transactionArgs({ type: "expense", amount: -5 })).toThrow();
    expect(() => transactionArgs({ type: "expense", amount: 1e9 })).toThrow();
  });
  it("rejects bad dates and unknown types", () => {
    expect(() => eventArgs({ name: "x", date: "2026-02-30", budget: 10 })).toThrow();
    expect(() => transactionArgs({ type: "gift", amount: 5 })).toThrow();
  });
  it("paid cannot exceed budget", () => {
    expect(() => eventArgs({ name: "KL", date: "2026-12-07", budget: 150, paid: 200 })).toThrow();
  });
  it("receivable needs who", () => {
    expect(() => receivableArgs({ amount: 30 })).toThrow();
    expect(receivableArgs({ who: "Ali", amount: 30 }).amount_sen).toBe(3000);
  });
});

describe("transactionPatch (C6b)", () => {
  it("only touches the fields sent", () => {
    expect(transactionPatch({ amount: 15 })).toEqual({ amount_sen: 1500 });
    expect(transactionPatch({ note: "tea", category: "Food" })).toEqual({ note: "tea", category: "food" });
    expect(transactionPatch({ type: "income", occurred_on: "2026-12-02" })).toEqual({ type: "income", occurred_on: "2026-12-02" });
  });
  it("empty and invalid bodies are rejected", () => {
    expect(() => transactionPatch({})).toThrow(/Nothing to update/);
    expect(() => transactionPatch({ type: "gift" })).toThrow(/type/);
    expect(() => transactionPatch({ amount: -1 })).toThrow();
    expect(() => transactionPatch({ occurred_on: "2026-02-30" })).toThrow();
  });
  it("explicit null (or empty) clears the note or event_id via the clear flags", () => {
    expect(transactionPatch({ note: null })).toEqual({ note: null, clear_note: true });
    expect(transactionPatch({ note: "" })).toEqual({ note: null, clear_note: true });
    expect(transactionPatch({ event_id: null })).toEqual({ event_id: null, clear_event: true });
  });
});

describe("personPatch (C5) and personArgs", () => {
  it("partial update only touches the fields sent", () => {
    expect(personPatch({ budget: 40 })).toEqual({ budget_sen: 4000 });
    expect(personPatch({ name: "Mum" })).toEqual({ name: "Mum" });
    expect(personPatch({ relation: "custom" })).toEqual({ relation: "custom" });
    expect(personPatch({ birthday: "3-14" })).toEqual({ birth_month: 3, birth_day: 14 });
    expect(personPatch({ birthday: "2001-03-14" })).toEqual({ birth_month: 3, birth_day: 14 });
    expect(personPatch({ birth_month: 5, birth_day: 1 })).toEqual({ birth_month: 5, birth_day: 1 });
  });
  it("empty and invalid bodies are rejected", () => {
    expect(() => personPatch({})).toThrow(/Nothing to update/);
    expect(() => personPatch({ birthday: "14-3" })).toThrow(/birth month/);
    expect(() => personPatch({ birthday: "2-30" })).toThrow(/birth day/);
    // a day alone is allowed (validated against the 31-day cap)
    expect(personPatch({ birth_day: 31 })).toEqual({ birth_day: 31 });
    expect(() => personPatch({ birth_day: 32 })).toThrow(/birth day/);
  });
  it("personArgs still requires name and birthday and defaults budget to 0", () => {
    expect(personArgs({ name: "Mum", birthday: "12-9" })).toEqual({ name: "Mum", relation: null, birth_month: 12, birth_day: 9, budget_sen: 0 });
    expect(() => personArgs({ birthday: "12-9" })).toThrow(/name/);
    expect(() => personArgs({ name: "Mum" })).toThrow(/birthday/);
    expect(personArgs({ name: "Dad", birthday: "8-31", relation: "parent", budget: 50 })).toMatchObject({ relation: "parent", budget_sen: 5000 });
  });
});

describe("profilePatch balance (C6c)", () => {
  it("accepts balance in RM (zero allowed) and converts to sen", () => {
    expect(profilePatch({ balance: 123.45 })).toMatchObject({ balance_sen: 12345 });
    expect(profilePatch({ balance: 0 })).toMatchObject({ balance_sen: 0 });
    expect(() => profilePatch({ balance: -5 })).toThrow();
    expect(() => profilePatch({})).toThrow(/Nothing to update/);
  });
});
