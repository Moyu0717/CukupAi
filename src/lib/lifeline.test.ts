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

  it("income on the horizon day is credited that day", () => {
    const r = project({ ...base(), next_income_sen: 20000 });
    expect(at(r, 9)).toBe(7500); // the day before income day is unchanged
    expect(at(r, 10)).toBe(25000); // 5000 as before + RM200 income on day 10
    expect(r.min_balance_sen).toBe(7500); // the dip now sits on day 9, the day before income
    expect(r.safe_to_spend_sen).toBe(7500);
  });

  it("zero or missing income changes nothing", () => {
    expect(project({ ...base(), next_income_sen: null })).toEqual(project(base()));
    expect(project({ ...base(), next_income_sen: 0 })).toEqual(project(base()));
  });

  it("income day with a shortfall: credited income can cover it", () => {
    // extra RM100 spend with no repayment: the path dips negative on day 9,
    // then the income lands on day 10 and lifts the end balance back up
    const r = project({ ...base(), next_income_sen: 10000, scenario: { extra_spend_sen: 10000 } });
    expect(at(r, 9)).toBe(-2500);
    expect(at(r, 10)).toBe(5000); // -5000 + RM100 income
    expect(r.min_balance_sen).toBe(-2500);
    expect(r.shortfall_date).toBe("2026-12-10"); // first negative day: day 10 spends to -5000 before the income lands
  });

  it("income date is today: the money is cash now, horizon stays estimated", () => {
    const r = project({ ...base(), next_income_date: "2026-12-01", next_income_sen: 20000 });
    expect(r.horizon_days).toBe(14);
    expect(r.horizon_estimated).toBe(true);
    expect(at(r, 0)).toBe(65000); // 45000 + RM200 income credited immediately
    expect(at(r, 1)).toBe(62500); // minus day 1's RM25 spend, nothing reserved for a future income
  });

  it("income date today with zero amount changes nothing", () => {
    expect(project({ ...base(), next_income_date: "2026-12-01", next_income_sen: 0 }).days[0].balance_sen).toBe(45000);
  });

  it("no income date, range set: monthly credit on the 1st at the low end", () => {
    // today 2026-12-20, no events; 2027-01-01 is day 12 of the estimated 14-day horizon
    const r = project({
      today: "2026-12-20",
      balance_sen: 45000,
      daily_essential_sen: 2500,
      emergency_reserve_sen: 0,
      next_income_date: null,
      next_income_sen: null,
      income_min_sen: 30000, // RM300 allowance, low end
      events: [],
      receivables: [],
    });
    expect(r.horizon_days).toBe(14);
    expect(r.horizon_estimated).toBe(true);
    expect(at(r, 11)).toBe(45000 - 11 * 2500); // 17500, no credit yet
    expect(at(r, 12)).toBe(45000 - 12 * 2500 + 30000); // the 1st: + RM300
    expect(at(r, 13)).toBe(at(r, 12) - 2500);
  });

  it("stale (past) income date + range: treated like no date, monthly credit on the 1st", () => {
    // the income date passed and was never updated — don't let it suppress the range
    const r = project({
      today: "2026-12-20",
      balance_sen: 45000,
      daily_essential_sen: 2500,
      emergency_reserve_sen: 0,
      next_income_date: "2026-12-10", // 10 days in the past
      next_income_sen: null,
      income_min_sen: 30000,
      events: [],
      receivables: [],
    });
    expect(r.horizon_days).toBe(14);
    expect(r.horizon_estimated).toBe(true);
    expect(at(r, 11)).toBe(45000 - 11 * 2500);
    expect(at(r, 12)).toBe(45000 - 12 * 2500 + 30000); // 2027-01-01: + RM300
    // identical to the no-date case above
    const noDate = project({
      today: "2026-12-20",
      balance_sen: 45000,
      daily_essential_sen: 2500,
      emergency_reserve_sen: 0,
      next_income_date: null,
      next_income_sen: null,
      income_min_sen: 30000,
      events: [],
      receivables: [],
    });
    expect(r).toEqual(noDate);
  });

  it("no income date and no range: behaviour unchanged", () => {
    const noRange = project({ ...base(), next_income_date: null, next_income_sen: null });
    const withZeroRange = project({ ...base(), next_income_date: null, next_income_sen: null, income_min_sen: 0 });
    expect(noRange).toEqual(withZeroRange);
    expect(noRange.horizon_days).toBe(14);
  });

  it("income date set but no amount: the range's low end is the amount", () => {
    // base() has next_income_date 2026-12-11 (day 10); give only income_min_sen
    const r = project({ ...base(), next_income_sen: null, income_min_sen: 10000 });
    expect(at(r, 9)).toBe(7500); // before income day, unchanged
    expect(at(r, 10)).toBe(7500 - 2500 + 10000); // day 10's spend + RM100 income
    // exact next_income_sen still wins over the range
    const exact = project({ ...base(), next_income_sen: 20000, income_min_sen: 10000 });
    expect(at(exact, 10)).toBe(7500 - 2500 + 20000);
  });
});
