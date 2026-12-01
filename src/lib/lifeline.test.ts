import { describe, expect, it } from "vitest";
import { project, type LifelineInput } from "./lifeline";

// Demo numbers from the spec: RM450, 10 days to next income, RM25/day,
// RM150 event on day 5 (unpaid), friend owes RM80 on day 4, no reserve.
const base = (): LifelineInput => ({
  today: "2026-12-01",
  balance_sen: 45000,
  daily_essential_sen: 2500,
  emergency_reserve_sen: 0,
  next_income_date: "2026-12-11",
  events: [{ id: "hack", date: "2026-12-06", budget_sen: 15000, paid_sen: 0, status: "planned" }],
  receivables: [{ id: "ali", expected_date: "2026-12-05", amount_sen: 8000, received_sen: 0, status: "pending" }],
});

const at = (r: ReturnType<typeof project>, day: number) => r.days[day].balance_sen;

describe("project", () => {
  it("1. baseline: receivable not counted", () => {
    const r = project(base());
    expect(r.horizon_days).toBe(10);
    expect([at(r, 4), at(r, 5), at(r, 10)]).toEqual([35000, 17500, 5000]);
    expect(r.safe_to_spend_sen).toBe(5000);
    expect(r.shortfall_date).toBeNull();
  });

  it("2. receivable arrives on time", () => {
    const r = project({ ...base(), scenario: { receivables_on_time: true } });
    expect([at(r, 4), at(r, 5), at(r, 10)]).toEqual([43000, 25500, 13000]);
  });

  it("3. buy RM100 shoes, repayment on time", () => {
    const r = project({ ...base(), scenario: { extra_spend_sen: 10000, receivables_on_time: true } });
    expect(at(r, 10)).toBe(3000);
    expect(r.shortfall_date).toBeNull();
  });

  it("4. buy RM100 shoes, repayment delayed: short on day 9", () => {
    const r = project({ ...base(), scenario: { extra_spend_sen: 10000 } });
    expect(at(r, 5)).toBe(7500);
    expect(at(r, 10)).toBe(-5000);
    expect(r.shortfall_date).toBe("2026-12-10");
    expect(at(r, 9)).toBe(-2500);
    expect(r.safe_to_spend_sen).toBe(0);
  });

  it("5. cancelled event is not reserved", () => {
    const input = base();
    input.events[0].status = "cancelled";
    expect(at(project(input), 10)).toBe(20000);
  });

  it("6. paid part of an event is not deducted twice", () => {
    const input = base();
    input.balance_sen = 37000;
    input.events[0].paid_sen = 8000;
    expect(at(project(input), 10)).toBe(5000);
  });

  it("uses the lowest point, not the end balance, for safe-to-spend", () => {
    // RM80 only arrives on the last day, so the money runs out on day 9 even though day 10 ends positive.
    const input = base();
    input.receivables[0].expected_date = "2026-12-11";
    const r = project({ ...input, scenario: { extra_spend_sen: 10000, receivables_on_time: true } });
    expect(r.end_balance_sen).toBe(3000);
    expect(r.min_balance_sen).toBe(-2500);
    expect(r.safe_to_spend_sen).toBe(0);
    expect(r.shortfall_date).toBe("2026-12-10");
  });

  it("falls back to a 14-day estimated horizon without an income date", () => {
    const r = project({ ...base(), next_income_date: null });
    expect(r.horizon_days).toBe(14);
    expect(r.horizon_estimated).toBe(true);
  });

  it("budget override changes the reservation", () => {
    const r = project({ ...base(), scenario: { event_budget_overrides: { hack: 12000 } } });
    expect(at(r, 10)).toBe(8000);
  });
});
