import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deleteTransaction, recordTransaction, updateTransaction } from "./ops";
import { transactionPatch, type TransactionArgs, type TransactionPatch } from "./validate";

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

// Fake client with per-table routing, for updateTransaction / deleteTransaction.
function fakeDb(opts: {
  tx?: Record<string, unknown> | null;
  profile?: Record<string, unknown> | null;
  rpcResult?: Record<string, unknown> | null;
}) {
  const profileUpdates: Record<string, unknown>[] = [];
  const rpcCalls: { fn: string; params: Record<string, unknown> }[] = [];
  const makeChain = (single: Record<string, unknown> | null, onProfileUpdate?: (patch: Record<string, unknown>) => void) => {
    const chain: any = {
      select: () => chain,
      eq: () => chain,
      maybeSingle: () => Promise.resolve({ data: single, error: null }),
      update: (patch: Record<string, unknown>) => {
        onProfileUpdate?.(patch);
        return chain;
      },
    };
    return chain;
  };
  const rpc = (fn: string, params: Record<string, unknown>) => {
    rpcCalls.push({ fn, params });
    return Promise.resolve({ data: opts.rpcResult ?? null, error: null });
  };
  const client = {
    from: (table: string) =>
      table === "transactions"
        ? makeChain(opts.tx ?? null)
        : makeChain(opts.profile ?? null, (p) => profileUpdates.push(p)),
    rpc,
  } as unknown as SupabaseClient;
  return { client, profileUpdates, rpcCalls };
}

const incomeTx = (over: Record<string, unknown> = {}) =>
  ({ id: "tx1", type: "income", amount_sen: 50000, occurred_on: "2026-12-01", ...over });

describe("updateTransaction: clear flags and income double-count guard", () => {
  it("forwards p_clear_note / p_clear_event for null note / event_id", async () => {
    const db = fakeDb({
      tx: incomeTx(),
      rpcResult: { id: "tx1", type: "expense", amount_sen: 800, category: "food", note: null, event_id: null, occurred_on: "2026-11-20", source: "manual", created_at: "2026-12-01T10:00:00Z" },
    });
    // the patch as PATCH /api/transactions/:id would build it: null flags a clear
    const patch: TransactionPatch = transactionPatch({ note: null, event_id: null, amount: 8 });
    await updateTransaction(db.client, "tx1", patch);
    const params = db.rpcCalls[0]!.params;
    expect(params.p_clear_note).toBe(true);
    expect(params.p_clear_event).toBe(true);
    expect(params.p_note).toBeNull();
    expect(params.p_event_id).toBeNull();
  });

  it("an ordinary edit sends clear false and still applies clearArrivedIncome when the row is income", async () => {
    const db = fakeDb({
      tx: incomeTx(),
      rpcResult: incomeTx({ occurred_on: "2026-12-11" }),
      profile: { user_id: "u1", next_income_date: "2026-12-11", income_cadence: "monthly" },
    });
    await updateTransaction(db.client, "tx1", { amount_sen: 60000 });
    const params = db.rpcCalls[0]!.params;
    expect(params.p_clear_note).toBe(false);
    expect(params.p_clear_event).toBe(false);
    // 008 bug 2: the row is income, so the projection must not double-count it
    expect(db.profileUpdates[0]).toMatchObject({ next_income_sen: null });
  });
});

describe("deleteTransaction: income restore", () => {
  it("deleting an income with no next_income_date restores date and amount", async () => {
    const db = fakeDb({ tx: incomeTx(), profile: { user_id: "u1", next_income_date: null } });
    await deleteTransaction(db.client, "tx1");
    expect(db.rpcCalls[0]).toMatchObject({ fn: "delete_transaction", params: { p_id: "tx1" } });
    expect(db.profileUpdates[0]).toMatchObject({ next_income_date: "2026-12-01", next_income_sen: 50000 });
  });

  it("a user-set next_income_date is left alone; expenses never restore", async () => {
    const set = fakeDb({ tx: incomeTx(), profile: { user_id: "u1", next_income_date: "2026-12-20" } });
    await deleteTransaction(set.client, "tx1");
    expect(set.profileUpdates).toHaveLength(0);

    const expense = fakeDb({ tx: { id: "tx2", type: "expense", amount_sen: 800, occurred_on: "2026-12-01" }, profile: { user_id: "u1", next_income_date: null } });
    await deleteTransaction(expense.client, "tx2");
    expect(expense.profileUpdates).toHaveLength(0);
  });

  it("a future income date is capped at today, and a missing row is a 404 before any RPC", async () => {
    const future = fakeDb({ tx: incomeTx({ occurred_on: "2027-06-01" }), profile: { user_id: "u1", next_income_date: null } });
    await deleteTransaction(future.client, "tx1");
    expect(future.profileUpdates[0]).toMatchObject({ next_income_sen: 50000 });
    expect((future.profileUpdates[0].next_income_date as string) < "2027-06-01").toBe(true);

    const gone = fakeDb({ tx: null });
    await expect(deleteTransaction(gone.client, "missing")).rejects.toMatchObject({ status: 404 });
    expect(gone.rpcCalls).toHaveLength(0);
  });
});
