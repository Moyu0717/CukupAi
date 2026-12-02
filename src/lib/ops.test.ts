import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { recordTransaction } from "./ops";
import type { TransactionArgs } from "./validate";

// Minimal stand-in for the supabase client: only the paths recordTransaction uses.
function fakeSupabase(profile: (Record<string, unknown> & { next_income_date: string | null; income_cadence: string | null }) | null, updateError: string | null = null) {
  const updates: Record<string, unknown>[] = [];
  const eqFilters: [string, unknown][] = [];
  const builder: any = {
    select: () => builder,
    eq: (col: string, val: unknown) => {
      eqFilters.push([col, val]);
      // eq("user_id", ...) terminates clearArrivedIncome's profile update
      return col === "user_id" ? Promise.resolve({ data: null, error: updateError }) : builder;
    },
    gte: () => builder,
    limit: () => Promise.resolve({ data: [], error: null }), // no duplicates
    maybeSingle: () => Promise.resolve({ data: profile, error: null }),
    update: (patch: Record<string, unknown>) => {
      updates.push(patch);
      return builder; // keeps chaining (.eq(...)) like a real PostgREST builder
    },
    rpc: () => Promise.resolve({ data: { id: "tx" }, error: null }),
  };
  // supabase.from(table) returns the chain; every table can share it here
  const client = { from: () => builder, rpc: builder.rpc } as unknown as SupabaseClient;
  return { client, updates, eqFilters };
}

const profile = (over: Record<string, unknown> = {}) => ({ user_id: "u1", next_income_date: "2026-12-11", income_cadence: "monthly", ...over });

const incomeArgs = (occurred_on: string): TransactionArgs =>
  ({ type: "income", amount_sen: 50000, category: "allowance", occurred_on, force: undefined } as unknown as TransactionArgs);

describe("clearArrivedIncome (ILMUcode review: income double-count)", () => {
  it("income on/after next_income_date clears the future income, scoped to the user", async () => {
    const { client, updates, eqFilters } = fakeSupabase(profile());
    await recordTransaction(client, incomeArgs("2026-12-11"), "manual");
    expect(updates[0]).toMatchObject({ next_income_date: "2027-01-10", next_income_sen: null });
    // the update must carry a WHERE: PostgREST rejects a filterless UPDATE
    expect(eqFilters).toContainEqual(["user_id", "u1"]);
  });

  it("no cadence: the date is cleared entirely", async () => {
    const { client, updates } = fakeSupabase(profile({ income_cadence: null }));
    await recordTransaction(client, incomeArgs("2026-12-15"), "manual");
    expect(updates[0]).toMatchObject({ next_income_date: null, next_income_sen: null });
  });

  it("income before the date (or an expense) leaves the profile alone", async () => {
    const early = fakeSupabase(profile());
    await recordTransaction(early.client, incomeArgs("2026-12-05"), "manual");
    expect(early.updates).toHaveLength(0);

    const expense = fakeSupabase(profile({ income_cadence: null }));
    await recordTransaction(
      expense.client,
      { type: "expense", amount_sen: 800, category: "food" } as unknown as TransactionArgs,
      "manual",
    );
    expect(expense.updates).toHaveLength(0);
  });

  it("no profile or no income date: nothing to clear", async () => {
    const none = fakeSupabase(null);
    await recordTransaction(none.client, incomeArgs("2026-12-11"), "manual");
    expect(none.updates).toHaveLength(0);

    const noDate = fakeSupabase(profile({ next_income_date: null }));
    await recordTransaction(noDate.client, incomeArgs("2026-12-11"), "manual");
    expect(noDate.updates).toHaveLength(0);
  });

  it("an update {error} reply does not fail the already-recorded transaction", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { client } = fakeSupabase(profile({ income_cadence: null }), "update rejected");
    await expect(recordTransaction(client, incomeArgs("2026-12-11"), "manual")).resolves.toBeTruthy();
    spy.mockRestore();
  });
});
