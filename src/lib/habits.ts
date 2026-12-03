import { addDays, daysBetween } from "./dates";

// Habit model: what this student usually spends per day, by type of day.
// Pure statistics (no AI), blended with the onboarding estimate while data is thin.

export type DayType = "class_weekday" | "class_weekend" | "break" | "holiday" | "ramadan";
export const DAY_TYPES: DayType[] = ["class_weekday", "class_weekend", "break", "holiday", "ramadan"];

export interface CalendarPeriod {
  kind: "term" | "break" | "exam" | "holiday";
  start_date: string;
  end_date: string;
}

export interface HabitTx {
  amount_sen: number;
  category: string;
  occurred_on: string;
}

/** Kedah, Kelantan and Terengganu rest on Friday and Saturday. */
const FRI_SAT_WEEKEND = new Set(["KDH", "KTN", "TRG"]);

export function weekendDays(stateCode: string | null | undefined): number[] {
  return stateCode && FRI_SAT_WEEKEND.has(stateCode) ? [5, 6] : [0, 6];
}

export interface DateRange { start: string; end: string }

/**
 * Sem break > public holiday (feed or added by the user) > Ramadan > class day (weekday / weekend).
 * Exam weeks count as class days.
 */
export function makeDayTyper(periods: CalendarPeriod[], holidays: Set<string>, weekend: number[] = [0, 6], ramadan: DateRange[] = []) {
  const breaks = periods.filter((p) => p.kind === "break");
  const own = periods.filter((p) => p.kind === "holiday");
  return (date: string): DayType => {
    if (breaks.some((p) => p.start_date <= date && date <= p.end_date)) return "break";
    if (holidays.has(date) || own.some((p) => p.start_date <= date && date <= p.end_date)) return "holiday";
    if (ramadan.some((r) => r.start <= date && date <= r.end)) return "ramadan";
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    return weekend.includes(dow) ? "class_weekend" : "class_weekday";
  };
}

export interface HabitModel {
  observed_days: number;
  /** Large single purchases left out of "usual" spending (travel tickets, gadgets). */
  one_offs: number;
  by_type: Record<DayType, { daily_sen: number; observed_days: number; spent_sen: number }>;
  by_category: { category: string; daily_sen: number }[];
}

/** Days of real data before we trust it as much as the user's own estimate. */
export const PRIOR_WEIGHT_DAYS = 7;
export const WINDOW_DAYS = 60;

/**
 * txs: past expenses NOT linked to a planned event (events are reserved separately).
 * Observed window: from the first logged day (max 60 days back) to yesterday; today is still running.
 */
export function buildHabits(opts: {
  today: string;
  txs: HabitTx[];
  typeOf: (date: string) => DayType;
  prior: Record<DayType, number>;
}): HabitModel {
  const { today, typeOf, prior } = opts;
  const windowStart = addDays(today, -WINDOW_DAYS);
  // One big purchase (a RM150 bus ticket home) is not a daily habit (ILMUcode review #11).
  const oneOffSen = Math.max(5000, 3 * Math.max(prior.class_weekday, prior.class_weekend));
  const recent = opts.txs.filter((t) => t.occurred_on >= windowStart && t.occurred_on < today);
  const txs = recent.filter((t) => t.amount_sen <= oneOffSen);
  const first = txs.reduce<string | null>((m, t) => (m === null || t.occurred_on < m ? t.occurred_on : m), null);

  const days = { class_weekday: 0, class_weekend: 0, break: 0, holiday: 0, ramadan: 0 } as Record<DayType, number>;
  const spent = { class_weekday: 0, class_weekend: 0, break: 0, holiday: 0, ramadan: 0 } as Record<DayType, number>;
  const n = first ? daysBetween(first, today) : 0;
  for (let i = 0; i < n; i++) days[typeOf(addDays(first!, i))]++;
  const byCat = new Map<string, number>();
  for (const t of txs) {
    spent[typeOf(t.occurred_on)] += t.amount_sen;
    byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amount_sen);
  }

  const by_type = {} as HabitModel["by_type"];
  for (const k of DAY_TYPES) {
    by_type[k] = {
      daily_sen: Math.round((prior[k] * PRIOR_WEIGHT_DAYS + spent[k]) / (PRIOR_WEIGHT_DAYS + days[k])),
      observed_days: days[k],
      spent_sen: spent[k],
    };
  }
  const by_category = n
    ? [...byCat].map(([category, s]) => ({ category, daily_sen: Math.round(s / n) })).sort((a, b) => b.daily_sen - a.daily_sen)
    : [];
  return { observed_days: n, one_offs: recent.length - txs.length, by_type, by_category };
}

export function priorsFrom(daily_essential_sen: number, break_daily_sen: number | null): Record<DayType, number> {
  return {
    class_weekday: daily_essential_sen,
    class_weekend: daily_essential_sen,
    holiday: daily_essential_sen,
    ramadan: daily_essential_sen,
    break: break_daily_sen ?? daily_essential_sen,
  };
}

// ---- Birthdays become yearly events ----

export interface Person {
  id: string;
  name: string;
  /** "custom" yearly items (anniversaries, subscriptions) keep their own name; people get "<name> birthday". */
  relation?: string | null;
  birth_month: number;
  birth_day: number;
  budget_sen: number;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Next birthday on or after today. 29 Feb (or 31st in short months) falls back to the month's last day. */
export function nextBirthday(today: string, month: number, day: number): string {
  const year = Number(today.slice(0, 4));
  for (const y of [year, year + 1]) {
    const last = new Date(Date.UTC(y, month, 0)).getUTCDate();
    const date = `${y}-${pad(month)}-${pad(Math.min(day, last))}`;
    if (date >= today) return date;
  }
  return today; // unreachable
}

export function birthdayEvents(people: Person[], today: string) {
  return people
    .filter((p) => p.budget_sen > 0)
    .map((p) => ({
      id: `birthday:${p.id}`,
      name: p.relation === "custom" ? p.name : `${p.name} birthday`,
      date: nextBirthday(today, p.birth_month, p.birth_day),
      budget_sen: p.budget_sen,
      paid_sen: 0,
      status: "planned" as const,
      kind: "birthday" as const,
    }));
}

// ---- Today's allowance ----

export interface TodayInput {
  min_balance_sen: number; // from the projection, which starts at the current balance
  horizon_days: number;
  emergency_reserve_sen: number;
  predicted_today_sen: number;
  spent_today_sen: number;
}

/**
 * allowance = today's usual spend + an equal share of the spare money until next income.
 * Spare money can be negative: then every day, today included, gets cut by its share.
 */
export function todayAllowance(i: TodayInput) {
  // Projection starts after today's spending so far; re-base as if today went as usual.
  const spare = i.min_balance_sen + i.spent_today_sen - i.predicted_today_sen - i.emergency_reserve_sen;
  const allowance = Math.max(0, Math.round(i.predicted_today_sen + spare / (i.horizon_days + 1)));
  const left = Math.max(0, allowance - i.spent_today_sen);
  const status = i.spent_today_sen > allowance ? "over" : spare < 0 ? "tight" : "ok";
  return { allowance_sen: allowance, left_sen: left, spare_sen: spare, status } as const;
}

// ---- Ramadan from the holiday feed ----

const RAYA = /hari raya (puasa|aidilfitri)|eid al-?fitr|aidilfitri/i;
const AWAL = /awal ramadan|ramadan begins|start of ramadan/i;

/** Ramadan = from "Awal Ramadan" (if listed) or 30 days before Hari Raya Aidilfitri, to the day before Raya. */
export function ramadanRanges(holidays: { date: string; name: string }[]): DateRange[] {
  const out: DateRange[] = [];
  const rayaYears = new Set<string>();
  for (const h of holidays) {
    if (!RAYA.test(h.name) || rayaYears.has(h.date.slice(0, 4))) continue;
    rayaYears.add(h.date.slice(0, 4));
    const awal = holidays.find((x) => AWAL.test(x.name) && x.date < h.date && x.date >= addDays(h.date, -31));
    out.push({ start: awal?.date ?? addDays(h.date, -30), end: addDays(h.date, -1) });
  }
  return out;
}

// ---- Semester income (PTPTN) ----

/**
 * When income comes per semester and no future income date is set, assume the next payment
 * arrives when the next term starts (ILMUcode review #10).
 */
export function inferNextIncome(today: string, nextIncome: string | null, cadence: string | null | undefined, periods: CalendarPeriod[]): string | null {
  if (nextIncome && nextIncome > today) return nextIncome;
  if (cadence !== "semester") return nextIncome;
  const next = periods.filter((p) => p.kind === "term" && p.start_date > today).sort((a, b) => a.start_date.localeCompare(b.start_date))[0];
  return next?.start_date ?? nextIncome;
}
