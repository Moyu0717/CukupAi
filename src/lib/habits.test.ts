import { describe, expect, it } from "vitest";
import { birthdayEvents, buildHabits, makeDayTyper, nextBirthday, priorsFrom, todayAllowance, weekendDays } from "./habits";

const typer = makeDayTyper(
  [{ kind: "break", start_date: "2026-12-20", end_date: "2027-01-10" }],
  new Set(["2026-12-25"]),
);

describe("day types", () => {
  it("break beats holiday, weekends by state", () => {
    expect(typer("2026-12-25")).toBe("break");
    expect(makeDayTyper([], new Set(["2026-12-25"]))("2026-12-25")).toBe("holiday");
    expect(typer("2026-12-05")).toBe("class_weekend"); // Saturday
    expect(typer("2026-12-04")).toBe("class_weekday"); // Friday
    expect(makeDayTyper([], new Set(), weekendDays("KTN"))("2026-12-04")).toBe("class_weekend");
  });
});

describe("habits", () => {
  it("no data -> prior", () => {
    const h = buildHabits({ today: "2026-12-10", txs: [], typeOf: typer, prior: priorsFrom(2500, 4000) });
    expect(h.by_type.class_weekday.daily_sen).toBe(2500);
    expect(h.by_type.break.daily_sen).toBe(4000);
    expect(h.observed_days).toBe(0);
  });

  it("blends real spending with the prior and ignores today", () => {
    // 7 weekdays + 2 weekend days observed (Dec 1..9), RM20 every weekday, RM50 each weekend day
    const txs = [];
    for (let d = 1; d <= 9; d++) {
      const date = `2026-12-0${d}`;
      txs.push({ occurred_on: date, amount_sen: typer(date) === "class_weekend" ? 5000 : 2000, category: "food" });
    }
    txs.push({ occurred_on: "2026-12-10", amount_sen: 99999, category: "food" });
    const h = buildHabits({ today: "2026-12-10", txs, typeOf: typer, prior: priorsFrom(2500, null) });
    expect(h.observed_days).toBe(9);
    expect(h.by_type.class_weekday.daily_sen).toBe(Math.round((2500 * 7 + 2000 * 7) / 14)); // 2250
    expect(h.by_type.class_weekend.daily_sen).toBe(Math.round((2500 * 7 + 10000) / 9)); // 3056
    expect(h.by_category[0]).toEqual({ category: "food", daily_sen: Math.round(24000 / 9) });
  });
});

describe("birthdays", () => {
  it("next occurrence and leap day", () => {
    expect(nextBirthday("2026-12-01", 12, 9)).toBe("2026-12-09");
    expect(nextBirthday("2026-12-01", 3, 2)).toBe("2027-03-02");
    expect(nextBirthday("2026-12-01", 2, 29)).toBe("2027-02-28");
    const ev = birthdayEvents([{ id: "m", name: "Mum", birth_month: 12, birth_day: 9, budget_sen: 5000 }], "2026-12-01");
    expect(ev[0]).toMatchObject({ id: "birthday:m", date: "2026-12-09", budget_sen: 5000 });
  });
  it("custom yearly items keep their name, people get '<name> birthday'", () => {
    const ev = birthdayEvents(
      [
        { id: "m", name: "Mum", relation: "parent", birth_month: 12, birth_day: 9, budget_sen: 5000 },
        { id: "s", name: "Spotify", relation: "custom", birth_month: 5, birth_day: 12, budget_sen: 12000 },
        { id: "n", name: "No relation", birth_month: 1, birth_day: 2, budget_sen: 3000 },
      ],
      "2026-12-01",
    );
    expect(ev.map((e) => e.name)).toEqual(["Mum birthday", "Spotify", "No relation birthday"]);
  });
});

describe("today allowance", () => {
  it("spreads spare money and cuts when short", () => {
    // projection min RM50 before today; after a usual RM25 today, RM25 spare over 11 days
    const ok = todayAllowance({ min_balance_sen: 5000, horizon_days: 10, emergency_reserve_sen: 0, predicted_today_sen: 2500, spent_today_sen: 0 });
    expect(ok).toMatchObject({ allowance_sen: 2727, left_sen: 2727, status: "ok" });
    // already spent RM10: the projection min dropped by RM10, allowance stays the same
    const mid = todayAllowance({ min_balance_sen: 4000, horizon_days: 10, emergency_reserve_sen: 0, predicted_today_sen: 2500, spent_today_sen: 1000 });
    expect(mid).toMatchObject({ allowance_sen: 2727, left_sen: 1727 });
    const short = todayAllowance({ min_balance_sen: -11000, horizon_days: 10, emergency_reserve_sen: 0, predicted_today_sen: 2500, spent_today_sen: 0 });
    expect(short).toMatchObject({ allowance_sen: 1273, status: "tight" });
  });
});

import { inferNextIncome, ramadanRanges } from "./habits";
describe("ILMUcode review: Ramadan, one-offs, manual holidays, PTPTN", () => {
  it("Ramadan from Hari Raya and the day-type order", () => {
    const r = ramadanRanges([{ date: "2027-03-10", name: "Hari Raya Aidilfitri" }, { date: "2027-03-11", name: "Hari Raya Aidilfitri (Day 2)" }]);
    expect(r).toEqual([{ start: "2027-02-08", end: "2027-03-09" }]);
    const t = makeDayTyper([{ kind: "holiday", start_date: "2027-02-20", end_date: "2027-02-20" }], new Set(), [0, 6], r);
    expect([t("2027-02-15"), t("2027-02-20"), t("2027-03-15")]).toEqual(["ramadan", "holiday", "class_weekday"]);
  });
  it("leaves big one-off purchases out of the habit", () => {
    const h = buildHabits({
      today: "2026-12-10",
      txs: [{ occurred_on: "2026-12-03", amount_sen: 15000, category: "transport" }, { occurred_on: "2026-12-03", amount_sen: 2000, category: "food" }],
      typeOf: typer,
      prior: priorsFrom(2500, null),
    });
    expect(h.one_offs).toBe(1);
    expect(h.by_category).toEqual([{ category: "food", daily_sen: Math.round(2000 / 7) }]);
  });
  it("semester income starts with the next term", () => {
    const periods = [{ kind: "term" as const, start_date: "2027-03-01", end_date: "2027-07-01" }];
    expect(inferNextIncome("2026-12-10", null, "semester", periods)).toBe("2027-03-01");
    expect(inferNextIncome("2026-12-10", "2026-12-20", "semester", periods)).toBe("2026-12-20");
    expect(inferNextIncome("2026-12-10", null, "monthly", periods)).toBeNull();
  });
});
