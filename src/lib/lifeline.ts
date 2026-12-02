import { addDays, daysBetween } from "./dates";

// Pure cash-flow projection. No database, no AI. All money in sen.

export type EventStatus = "planned" | "cancelled" | "completed";

export interface LifelineEvent {
  id: string;
  date: string;
  budget_sen: number;
  paid_sen: number;
  status: EventStatus;
}

export interface LifelineReceivable {
  id: string;
  expected_date: string | null;
  amount_sen: number;
  received_sen: number;
  status: "pending" | "settled";
}

export interface Scenario {
  extra_spend_sen?: number;
  receivables_on_time?: boolean;
  event_budget_overrides?: Record<string, number>;
}

export interface LifelineInput {
  today: string;
  balance_sen: number;
  daily_essential_sen: number;
  emergency_reserve_sen: number;
  next_income_date: string | null;
  /** Amount of the next income. Credited on the income day itself. */
  next_income_sen?: number | null;
  /**
   * Low end of the user's allowance range. Two jobs: when the next income date
   * is unknown, assume it monthly on the 1st (conservative); when the date is
   * known but the amount isn't, use it as the amount.
   */
  income_min_sen?: number | null;
  events: LifelineEvent[];
  receivables: LifelineReceivable[];
  scenario?: Scenario;
  /** Predicted spending for a given date (habit model). Falls back to daily_essential_sen. */
  daily_sen_for?: (date: string) => number;
}

export interface LifelineDay {
  day: number;
  date: string;
  balance_sen: number;
  spend_sen: number;
}

export interface LifelineResult {
  horizon_days: number;
  horizon_estimated: boolean;
  days: LifelineDay[];
  end_balance_sen: number;
  min_balance_sen: number;
  safe_to_spend_sen: number;
  risk_date: string | null;
  shortfall_date: string | null;
}

export const DEFAULT_HORIZON_DAYS = 14;

/** The next income's amount: the exact figure, else the low end of the range. */
function effectiveIncome(input: LifelineInput): number {
  if (input.next_income_sen != null && input.next_income_sen > 0) return input.next_income_sen;
  return input.income_min_sen ?? 0;
}

export function project(input: LifelineInput): LifelineResult {
  const scenario = input.scenario ?? {};
  const overrides = scenario.event_budget_overrides ?? {};

  let balance = input.balance_sen - (scenario.extra_spend_sen ?? 0);

  let horizon = DEFAULT_HORIZON_DAYS;
  let estimated = true;
  let incomeOffset: number | null = null;
  let hasFutureIncomeDate = false;
  if (input.next_income_date) {
    const h = daysBetween(input.today, input.next_income_date);
    if (h >= 1) {
      horizon = h;
      estimated = false;
      incomeOffset = h;
      hasFutureIncomeDate = true;
    } else if (h === 0 && effectiveIncome(input) > 0) {
      // income lands today: it's cash now, not a future flow — add it to the
      // starting balance and keep the usual 14-day estimated horizon
      balance += effectiveIncome(input);
    }
    // a past (stale) date is treated as "no date" below: the user never updated
    // it after the money arrived, and inferNextIncome keeps returning it
  }

  // Money leaving or arriving on each day offset (1..horizon).
  const flows = new Map<number, number>();
  const addFlow = (day: number, sen: number) => flows.set(day, (flows.get(day) ?? 0) + sen);

  // The projection ends on the income day; credit the income when it arrives
  // that day, or safe-to-spend is understated by that day's spend.
  if (incomeOffset != null && effectiveIncome(input) > 0) {
    addFlow(incomeOffset, effectiveIncome(input));
  } else if (!hasFutureIncomeDate && (input.income_min_sen ?? 0) > 0) {
    // No future income date (never set, or stale): assume the allowance arrives
    // monthly on the 1st (conservative — always the low end) inside the horizon.
    const monthly = input.income_min_sen!;
    for (let d = 1; d <= horizon; d++) {
      const date = addDays(input.today, d);
      if (date.endsWith("-01")) addFlow(d, monthly);
    }
  }

  for (const ev of input.events) {
    if (ev.status !== "planned") continue;
    const budget = overrides[ev.id] ?? ev.budget_sen;
    const unpaid = Math.max(0, budget - ev.paid_sen);
    if (unpaid === 0) continue;
    const offset = Math.max(1, daysBetween(input.today, ev.date)); // overdue events count as due tomorrow
    if (offset > horizon) continue;
    addFlow(offset, -unpaid);
  }

  if (scenario.receivables_on_time) {
    for (const r of input.receivables) {
      if (r.status !== "pending" || !r.expected_date) continue;
      const outstanding = Math.max(0, r.amount_sen - r.received_sen);
      const offset = Math.max(1, daysBetween(input.today, r.expected_date));
      if (offset > horizon || outstanding === 0) continue;
      addFlow(offset, outstanding);
    }
  }

  const days: LifelineDay[] = [{ day: 0, date: input.today, balance_sen: balance, spend_sen: 0 }];
  let min = balance;
  let riskDate: string | null = balance < input.emergency_reserve_sen ? input.today : null;
  let shortfallDate: string | null = balance < 0 ? input.today : null;

  for (let d = 1; d <= horizon; d++) {
    const date = addDays(input.today, d);
    const spend = input.daily_sen_for ? input.daily_sen_for(date) : input.daily_essential_sen;
    balance += (flows.get(d) ?? 0) - spend;
    days.push({ day: d, date, balance_sen: balance, spend_sen: spend });
    if (balance < min) min = balance;
    if (riskDate === null && balance < input.emergency_reserve_sen) riskDate = date;
    if (shortfallDate === null && balance < 0) shortfallDate = date;
  }

  return {
    horizon_days: horizon,
    horizon_estimated: estimated,
    days,
    end_balance_sen: balance,
    min_balance_sen: min,
    safe_to_spend_sen: Math.max(0, min - input.emergency_reserve_sen),
    risk_date: riskDate,
    shortfall_date: shortfallDate,
  };
}
