// Regenerate frontend mocks from the real engine (no database, no AI):  npx tsx scripts/mocks.ts
import { writeFileSync } from "node:fs";
import { buildToday, contextOf, eventOut, habitsOut, lifelineOut, profileOut, receivableOut, runLifeline, type Snapshot } from "../src/lib/data";
import { addDays } from "../src/lib/dates";
import { rewind } from "../src/lib/rewind";

const today = "2026-12-02";
const d = (n: number) => addDays(today, n);
const tx = (n: number, amt: number, category: string, note: string) => ({
  id: `tx${n}${note}`, type: "expense" as const, amount_sen: amt, category, note, occurred_on: d(n), source: "manual", event_id: null, created_at: `${d(n)}T12:00:00Z`,
});
const history = [];
for (let i = -14; i <= -1; i++) {
  const dow = new Date(`${d(i)}T00:00:00Z`).getUTCDay();
  history.push(tx(i, dow === 0 || dow === 6 ? 3200 : 1800, "food", "meals"));
  if (i % 3 === 0) history.push(tx(i, 900, "food", "bubble tea"));
}
history.push(tx(0, 650, "food", "breakfast"));
const snap: Snapshot = {
  today,
  profile: {
    user_id: "demo", display_name: "Ali", language: "mixed", balance_sen: 45000, daily_essential_sen: 2500, emergency_reserve_sen: 0,
    next_income_date: d(10), next_income_sen: 50000, country: "MY", state_code: "MLK", break_daily_sen: 1500, auto_record_notifications: false, income_cadence: "monthly",
  },
  events: [{ id: "ev-kl", name: "KL hackathon trip", date: d(5), budget_sen: 15000, paid_sen: 0, status: "planned" }],
  receivables: [{ id: "rc-ali", who: "Ali", amount_sen: 8000, received_sen: 0, expected_date: d(4), status: "pending" }],
  calendar: [
    { id: "cal1", kind: "term", label: "Semester 1", start_date: d(-60), end_date: d(13) },
    { id: "cal2", kind: "break", label: "Semester break", start_date: d(28), end_date: d(70) },
  ],
  people: [{ id: "p-mum", name: "Mum", relation: "parent", birth_month: 12, birth_day: 9, budget_sen: 5000 }],
  holidays: [{ date: "2026-12-25", name: "Christmas Day" }],
  habitTxs: history.map(({ amount_sen, category, occurred_on }) => ({ amount_sen, category, occurred_on })),
};
const ctx = contextOf(snap);
const out = (name: string, v: unknown) => writeFileSync(`mocks/${name}.json`, JSON.stringify(v, null, 2) + "\n");

out("state", {
  today,
  profile: profileOut(snap.profile),
  lifeline: lifelineOut(runLifeline(snap)),
  today_budget: buildToday(snap),
  habits: habitsOut(ctx.habits),
  events: snap.events.map(eventOut),
  birthdays: ctx.birthdays.map((e) => ({ ...eventOut(e), kind: "birthday" })),
  holidays: snap.holidays,
  receivables: snap.receivables.map(receivableOut),
  transactions: [],
});
out("today", buildToday(snap));
out("habits", habitsOut(ctx.habits));
const bubble = history.filter((t) => t.note === "bubble tea");
out("rewind", rewind(snap, bubble));
out("ingest-proposed", {
  status: "proposed", via: "rules",
  action: { id: "act-1", tool_name: "record_transaction", args: { type: "expense", amount: 8.5, category: "food", note: "ZUS COFFEE UTEM", date: today }, possible_duplicate: false },
});
out("people", { people: [{ id: "p-mum", name: "Mum", relation: "parent", birth_month: 12, birth_day: 9, budget: 50, next: "2026-12-09" }] });
out("calendar", { periods: snap.calendar });
console.log("mocks written");
