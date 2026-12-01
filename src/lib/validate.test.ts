import { describe, expect, it } from "vitest";
import { eventArgs, receivableArgs, transactionArgs } from "./validate";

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
