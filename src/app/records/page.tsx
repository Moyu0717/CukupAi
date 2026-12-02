"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BottomNav, Card, Pill, PreviewBanner, rm, Loading, ErrorNote, Button, Hero } from "@/components/ui";
import { EmptyLeaves } from "@/components/illustrations";
import { PlusIcon, AlertIcon, MealsIcon, CartIcon, BusIcon, BookIcon, ReceiptIcon, FilmIcon, BankIcon, CaseIcon, PinIcon, CloseIcon, CheckIcon } from "@/components/icons";
import { useApp } from "@/lib/app-shell";
import {
  fetchTransactions,
  fetchEvents,
  fetchReceivables,
  fetchPendingActions,
  confirmAction,
  rejectAction,
  simulateBankAlert,
  createTransaction,
  deleteTransaction,
  createReceivable,
  settleReceivable,
  supabaseConfigured,
  type Transaction,
  type EventItem,
  type Receivable,
  type PendingAction,
  type StateResponse,
} from "@/lib/client";
import { previewState } from "@/lib/preview";
import { todayMY } from "@/lib/time";

type Tab = "Transactions" | "Events" | "Pending";

const fmtDay = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" });

// Must match the backend's category set (src/lib/validate.ts); unknown
// categories would be silently saved as "other".
const CATEGORIES = ["food", "transport", "rent", "bills", "shopping", "entertainment", "education", "allowance", "salary", "other"] as const;

export default function RecordsPage() {
  const { state, previewMode, refresh, loading: appLoading, malay } = useApp();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("Transactions");
  const [tx, setTx] = useState<Transaction[] | null>(null);
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [recvs, setRecvs] = useState<Receivable[] | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<PendingAction[] | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  const loadPending = async () => {
    if (previewMode) {
      if (pending === null) {
        setPending([
          { id: "p1", tool_name: "record_transaction", source: "notification", created_at: "", args: { type: "expense", amount: 8.5, category: "food", note: "ZUS COFFEE UTEM" } },
          { id: "p2", tool_name: "record_transaction", source: "notification", created_at: "", args: { type: "expense", amount: 4.8, category: "food", note: "Kantin FTMK" } },
        ]);
      }
      return;
    }
    try {
      const res = await fetchPendingActions();
      setPending(res.actions.filter((a) => a.tool_name === "record_transaction"));
    } catch {
      setPending([]);
    }
  };

  const confirmPending = async (a: PendingAction) => {
    setActionBusy(a.id);
    setError("");
    try {
      if (!previewMode) {
        await confirmAction(a.id);
        void refresh();
        await loadAll();
        await loadPending();
      } else {
        setPending((list) => (list ?? []).filter((x) => x.id !== a.id));
      }
    } catch (err) {
      const e2 = err as Error & { status?: number };
      setError(e2.status === 429 ? "Too many requests, try again in a minute" : e2.message || "Could not confirm.");
    } finally {
      setActionBusy(null);
    }
  };

  const rejectPending = async (a: PendingAction) => {
    setActionBusy(a.id);
    setError("");
    try {
      if (!previewMode) await rejectAction(a.id);
      if (previewMode) setPending((list) => (list ?? []).filter((x) => x.id !== a.id));
      else await loadPending();
    } catch (err) {
      const e2 = err as Error & { status?: number };
      setError(e2.status === 429 ? "Too many requests, try again in a minute" : e2.message || "Could not reject.");
    } finally {
      setActionBusy(null);
    }
  };

  const simulateAlert = async () => {
    setActionBusy("simulate");
    setError("");
    try {
      await simulateBankAlert(Math.floor(Math.random() * 5));
      await loadPending();
    } catch (err) {
      const e2 = err as Error & { status?: number };
      setError(e2.status === 429 ? "Too many requests, try again in a minute" : e2.message || "Could not simulate.");
    } finally {
      setActionBusy(null);
    }
  };

  // add-transaction sheet
  const [addTx, setAddTx] = useState(false);
  const [type, setType] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("food");
  const [note, setNote] = useState("");
  const [occurred, setOccurred] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmTx, setConfirmTx] = useState<Transaction | null>(null);
  const [dupPending, setDupPending] = useState(false);

  // receivable sheets
  const [addRecv, setAddRecv] = useState(false);
  const [who, setWho] = useState("");
  const [rAmount, setRAmount] = useState("");
  const [rDate, setRDate] = useState("");
  const [settling, setSettling] = useState<Receivable | null>(null);
  const [settleAmt, setSettleAmt] = useState("");

  const loadAll = async () => {
    try {
      setError("");
      if (previewMode) {
        const p = previewState();
        setTx(p.transactions);
        setEvents(p.events);
        setRecvs(p.receivables);
        return;
      }
      const [t, e, r] = await Promise.all([fetchTransactions(), fetchEvents(), fetchReceivables()]);
      setTx(t.transactions);
      setEvents(e.events);
      setRecvs(r.receivables);
    } catch (err) {
      const e2 = err as Error & { status?: number };
      if (e2.status === 401) {
        // no session — send the visitor to the sign-in flow
        router.replace("/welcome");
        return;
      }
      setError(e2.message || "Could not load records.");
    }
  };

  // load after mount — calling setState during render throws (React rules)
  useEffect(() => {
    if (previewMode || !appLoading) {
      void loadAll();
      void loadPending();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appLoading, previewMode]);

  const loaded = tx !== null;
  if (!loaded) return error ? <div className="paper-texture min-h-dvh px-5"><ErrorNote message={error} onRetry={() => void loadAll()} /></div> : <Loading />;

  const submitTx = async (e?: FormEvent, force = false) => {
    e?.preventDefault();
    const n = Number(amount);
    if (isNaN(n) || n <= 0) return setError("Enter a valid amount.");
    setBusy(true);
    setError("");
    try {
      await createTransaction({
        type,
        amount: n,
        category,
        note: note.trim() || undefined,
        occurred_on: occurred || undefined,
        force,
      });
      setAddTx(false);
      setDupPending(false);
      setAmount(""); setNote(""); setOccurred("");
      await loadAll();
      if (!previewMode) void refresh();
    } catch (err) {
      const apiErr = err as Error & { code?: string };
      if (apiErr.code === "possible_duplicate") {
        setDupPending(true);
        setError("Looks like you entered this in the last 10 minutes. Tap Save again to record it anyway.");
      } else {
        setError(apiErr.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const removeTx = async (t: Transaction) => {
    setBusy(true);
    try {
      await deleteTransaction(t.id);
      await loadAll();
      setConfirmTx(null);
      if (!previewMode) void refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
    } finally {
      setBusy(false);
    }
  };

  const submitRecv = async (e?: FormEvent) => {
    e?.preventDefault();
    const n = Number(rAmount);
    if (!who.trim()) return setError("Who owes you?");
    if (isNaN(n) || n <= 0) return setError("Enter a valid amount.");
    setBusy(true);
    setError("");
    try {
      await createReceivable({ who: who.trim(), amount: n, expected_date: rDate || undefined });
      setAddRecv(false);
      setWho(""); setRAmount(""); setRDate("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  };

  const submitSettle = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!settling) return;
    setBusy(true);
    setError("");
    try {
      const amt = settleAmt.trim() === "" ? undefined : Number(settleAmt);
      if (amt != null && (isNaN(amt) || amt <= 0)) throw new Error("Enter a valid amount, or leave empty for full settlement.");
      await settleReceivable(settling.id, amt);
      setSettling(null);
      setSettleAmt("");
      await loadAll();
      if (!previewMode) void refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not settle.");
    } finally {
      setBusy(false);
    }
  };

  const pendingRecv = (recvs ?? []).filter((r) => r.status === "pending");
  const pendingTotal = pendingRecv.reduce((s, r) => s + (r.amount - r.received), 0);

  // this-month summary from transactions, in Malaysian time (backend's "today" is MY)
  const monthKey = (state?.today ?? todayMY()).slice(0, 7);
  const monthTx = (tx ?? []).filter((t) => t.occurred_on.startsWith(monthKey));
  const monthSpent = monthTx.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const monthEarned = monthTx.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);

  const catIcon = (c: string) => {
    const map: Record<string, (props: { size?: number; className?: string }) => React.ReactElement> = {
      food: MealsIcon, groceries: CartIcon, shopping: CartIcon, transport: BusIcon, study: BookIcon, education: BookIcon,
      bills: ReceiptIcon, rent: ReceiptIcon, fun: FilmIcon, entertainment: FilmIcon, allowance: BankIcon, salary: CaseIcon, other: PinIcon,
    };
    const Icon = map[c] ?? PinIcon;
    return <Icon size={16} />;
  };

  return (
    <div className="paper-texture min-h-dvh pb-28">
      <div className="mx-auto max-w-md px-5 pt-safe pt-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-[26px] font-semibold text-ink">{malay ? "Rekod" : "Records"}</h1>
            <p className="mt-0.5 text-[13px] text-ink-soft">Your financial journal.</p>
          </div>
        </div>

        <Hero
          src="/assets/cukup/records-wallet.webp"
          alt="Open journal with sage wallet, coins and receipts"
          height={180}
          tint="#ECDDC7"
          position="center 60%"
        />
        {previewMode && <div className="-mt-4 relative z-10"><PreviewBanner /></div>}

        <div className="relative z-10 -mt-4 flex rounded-xl bg-card p-1 shadow-lift">
          {(["Transactions", "Events", "Pending"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 rounded-lg py-2 text-[13px] font-semibold transition-all duration-200 ${
                tab === t ? "bg-card text-forest shadow-card" : "text-ink-soft hover:text-ink"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {error && <p className="mt-2 text-[12.5px] text-risk">{error}</p>}

        {/* This Month summary */}
        <Card className="mt-4 px-4 py-3.5">
          <div className="flex items-baseline justify-between">
            <p className="text-[14px] font-semibold text-ink">This Month</p>
            <p className="text-[15px] font-semibold text-ink">{rm(monthSpent)}</p>
          </div>
          <p className="mt-0.5 text-[11.5px] text-ink-soft">
            {rm(monthEarned)} income · net <span className={monthEarned - monthSpent >= 0 ? "font-medium text-forest" : "font-medium text-risk"}>{rm(monthEarned - monthSpent)}</span>
          </p>
        </Card>

        {/* ── From bank alerts ── */}
        {!previewMode && (
          <button
            onClick={() => void simulateAlert()}
            disabled={actionBusy === "simulate"}
            className="mt-4 px-1 text-[12px] text-forest underline disabled:opacity-40"
          >
            Simulate a bank alert
          </button>
        )}
        {(pending ?? []).length > 0 && (
          <div className="mt-4 animate-fade">
            <div className="flex items-baseline justify-between px-1">
              <p className="text-[14px] font-semibold text-ink">From bank alerts</p>
              <p className="text-[11px] text-ink-soft">Saved only after you confirm</p>
            </div>
            <div className="mt-2 space-y-2">
              {(pending ?? []).map((a) => {
                const args = a.args as { type?: string; amount?: number; category?: string; note?: string };
                const note = args.note || args.category || "Transaction";
                const income = args.type === "income";
                return (
                  <div
                    key={a.id}
                    className="h-16 rounded-2xl bg-card border-[1.5px] border-dashed border-[#E0B98E] px-3 flex items-center gap-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-bold text-ink">{note}</p>
                      <p className="text-[11.5px] text-ink-soft">{args.category}</p>
                    </div>
                    <span className={`shrink-0 text-[14px] font-semibold ${income ? "text-forest" : "text-risk"}`}>
                      {income ? "+" : "−"}{rm(args.amount ?? 0)}
                    </span>
                    <button
                      onClick={() => void rejectPending(a)}
                      disabled={actionBusy === a.id}
                      aria-label={`Reject ${note}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:text-risk disabled:opacity-40"
                    >
                      <CloseIcon size={16} />
                    </button>
                    <button
                      onClick={() => void confirmPending(a)}
                      disabled={actionBusy === a.id}
                      aria-label={`Confirm ${note}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-forest text-cream transition-all active:scale-95 disabled:opacity-40"
                    >
                      <CheckIcon size={16} className="text-white" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Transactions ── */}
        {tab === "Transactions" && (
          <div className="mt-4 space-y-2 animate-fade">
            {tx.length === 0 && (
              <Card className="px-4 py-8 text-center">
                <EmptyLeaves className="mx-auto w-36" />
                <p className="mt-1 text-[13px] text-ink-soft">Nothing recorded yet.</p>
              </Card>
            )}
            {tx.map((t, i) => (
              <Card key={t.id} className="flex items-center gap-3 px-4 py-3" delay={Math.min(i * 30, 200)}>
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    t.type === "income" ? "bg-sage-soft text-forest" : "bg-sand text-warn"
                  }`}
                  aria-hidden
                >
                  {catIcon(t.category)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-ink">{t.note || t.category}</p>
                  <p className="text-[11.5px] text-ink-soft">{fmtDay(t.occurred_on)}</p>
                </div>
                <span className={`shrink-0 text-[14px] font-semibold ${t.type === "income" ? "text-forest" : "text-risk"}`}>
                  {t.type === "income" ? "+" : "−"} {rm(t.amount)}
                </span>
                <button
                  onClick={() => setConfirmTx(t)}
                  disabled={busy}
                  aria-label={`Delete ${t.note || t.category}`}
                  className="shrink-0 text-[12px] font-medium text-ink-soft/70 transition-colors hover:text-risk disabled:opacity-40"
                >
                  ✕
                </button>
              </Card>
            ))}
            <Button className="mt-2 w-full" variant="soft" onClick={() => setAddTx(true)}>
              <PlusIcon size={16} /> Record income or expense
            </Button>
          </div>
        )}

        {/* ── Events ── */}
        {tab === "Events" && (
          <div className="mt-4 space-y-2.5 animate-fade">
            {(events ?? []).length === 0 && (
              <Card className="px-4 py-8 text-center text-[13px] text-ink-soft">No events yet — plan one in the Planner.</Card>
            )}
            {(events ?? []).map((e, i) => {
              const unpaid = Math.max(e.budget - e.paid, 0);
              return (
                <Card key={e.id} className="flex items-center gap-3 px-4 py-3.5" delay={i * 40}>
                  <div className="flex h-10 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-sage-soft">
                    <span className="text-[10px] font-semibold uppercase leading-none text-forest">
                      {new Date(`${e.date}T00:00:00`).toLocaleDateString("en-MY", { month: "short" })}
                    </span>
                    <span className="text-[13px] font-semibold leading-tight text-ink">{new Date(`${e.date}T00:00:00`).getDate()}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-ink">{e.name}</p>
                    <p className="text-[11.5px] text-ink-soft">
                      {rm(e.budget)} · {unpaid > 0 ? `${rm(unpaid)} unpaid` : "fully paid"}
                    </p>
                  </div>
                  <Pill tone={e.status === "planned" ? (unpaid > 0 ? "sand" : "sage") : "muted"}>
                    {e.status === "planned" ? (unpaid > 0 ? "Reserving" : "Ready") : e.status}
                  </Pill>
                </Card>
              );
            })}
            <p className="px-1 text-[11.5px] leading-relaxed text-ink-soft/80">
              Only unpaid event budgets are reserved from your safe-to-spend. Money already paid lives in Transactions.
            </p>
          </div>
        )}

        {/* ── Pending money ── */}
        {tab === "Pending" && (
          <div className="mt-4 space-y-2.5 animate-fade">
            <Card className="flex items-center justify-between px-4 py-3">
              <div>
                <p className="text-[13px] font-semibold text-ink">Pending total</p>
                <p className="text-[11.5px] text-ink-soft">Not counted as cash yet</p>
              </div>
              <span className="text-[16px] font-semibold text-warn">{rm(pendingTotal)}</span>
            </Card>

            {pendingRecv.length === 0 && (
              <Card className="px-4 py-8 text-center text-[13px] text-ink-soft">Nothing pending — everyone settled up.</Card>
            )}
            {pendingRecv.map((r, i) => {
              const outstanding = r.amount - r.received;
              return (
                <Card key={r.id} className="p-4" delay={i * 40}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[14.5px] font-semibold text-ink">{r.who}</p>
                      <p className="mt-0.5 text-[12px] text-ink-soft">
                        {r.expected_date ? `Expected ${fmtDay(r.expected_date)}` : "No expected date"}
                        {r.received > 0 && ` · received ${rm(r.received)} of ${rm(r.amount)}`}
                      </p>
                    </div>
                    <span className="shrink-0 text-[15px] font-semibold text-ink">{rm(outstanding)}</span>
                  </div>
                  <div className="mt-3">
                    <button
                      onClick={() => { setSettling(r); setSettleAmt(String(outstanding)); }}
                      className="w-full rounded-full bg-forest py-2.5 text-[13px] font-semibold text-cream transition-all active:scale-[0.98]"
                    >
                      Record repayment
                    </button>
                  </div>
                </Card>
              );
            })}

            <Button className="mt-1 w-full" variant="soft" onClick={() => setAddRecv(true)}>
              <PlusIcon size={16} /> Add money owed to you
            </Button>
          </div>
        )}
      </div>

      {/* add transaction sheet */}
      {addTx && (
        <Sheet title="Record transaction" onClose={() => { setAddTx(false); setDupPending(false); setError(""); }}>
          <form onSubmit={(e) => void submitTx(e, dupPending)}>
            <div className="flex gap-2">
              {(["expense", "income"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setType(t); setCategory(t === "income" ? "allowance" : "food"); }}
                  className={`flex-1 rounded-full py-2.5 text-[13px] font-semibold capitalize transition-all ${
                    type === t ? "bg-forest text-cream" : "bg-sand/70 text-ink-soft"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <input
              autoFocus
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount in RM"
              className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[18px] font-semibold focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
            />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`rounded-full px-3 py-1.5 text-[12px] font-medium capitalize transition-all ${
                    category === c ? "bg-forest text-cream" : "bg-sand/70 text-ink-soft"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note (optional)"
              className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14px] focus:border-forest focus:outline-none"
            />
            <input
              type="date"
              value={occurred}
              onChange={(e) => setOccurred(e.target.value)}
              className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14px] text-ink focus:border-forest focus:outline-none"
            />
            {error && <p className="mt-2.5 text-[12.5px] leading-relaxed text-risk">{error}</p>}
            <Button type="submit" className="mt-3 w-full" disabled={busy}>
              {busy ? "Saving…" : dupPending ? "Save anyway" : "Save"}
            </Button>
          </form>
        </Sheet>
      )}

      {/* add receivable sheet */}
      {addRecv && (
        <Sheet title="Money owed to you" onClose={() => setAddRecv(false)}>
          <form onSubmit={(e) => void submitRecv(e)}>
            <input
              autoFocus
              value={who}
              onChange={(e) => setWho(e.target.value)}
              placeholder="From whom, e.g. Ali"
              className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
            />
            <input
              inputMode="decimal"
              value={rAmount}
              onChange={(e) => setRAmount(e.target.value)}
              placeholder="Amount in RM"
              className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[16px] font-semibold focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
            />
            <input
              type="date"
              value={rDate}
              onChange={(e) => setRDate(e.target.value)}
              className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14px] text-ink focus:border-forest focus:outline-none"
            />
            <p className="mt-2 text-[11.5px] leading-relaxed text-ink-soft/80">
              This money stays pending — it only becomes cash when you record the repayment.
            </p>
            {error && <p className="mt-2.5 text-[12.5px] text-risk">{error}</p>}
            <Button type="submit" className="mt-3 w-full" disabled={busy}>
              {busy ? "Saving…" : "Add"}
            </Button>
          </form>
        </Sheet>
      )}

      {/* settle sheet */}
      {settling && (
        <Sheet title={`Repayment from ${settling.who}`} onClose={() => setSettling(null)}>
          <form onSubmit={(e) => void submitSettle(e)}>
            <p className="text-[13px] text-ink-soft">
              Outstanding: <span className="font-semibold text-ink">{rm(settling.amount - settling.received)}</span>
            </p>
            <input
              autoFocus
              inputMode="decimal"
              value={settleAmt}
              onChange={(e) => setSettleAmt(e.target.value)}
              placeholder="Amount received (empty = full)"
              className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[16px] font-semibold focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
            />
            {error && <p className="mt-2.5 text-[12.5px] text-risk">{error}</p>}
            <Button type="submit" className="mt-3 w-full" disabled={busy}>
              {busy ? "Saving…" : "Record repayment"}
            </Button>
          </form>
        </Sheet>
      )}
      {/* delete-transaction confirm sheet */}
      {confirmTx && (
        <Sheet title="Delete this record?" onClose={() => setConfirmTx(null)}>
          <p className="text-[13.5px] leading-relaxed text-ink-soft">
            {confirmTx.note || confirmTx.category} · {confirmTx.type === "income" ? "+" : "−"} {rm(confirmTx.amount)} on{" "}
            {fmtDay(confirmTx.occurred_on)}. This cannot be undone.
          </p>
          <Button className="mt-3 w-full" variant="danger" disabled={busy} onClick={() => void removeTx(confirmTx)}>
            {busy ? "Deleting…" : "Delete"}
          </Button>
        </Sheet>
      )}
      <BottomNav />
    </div>
  );
}

function Sheet({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-ink/30 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className="mx-auto w-full max-w-md rounded-t-3xl bg-card p-5 pb-28 animate-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
        <h2 className="font-journal text-[18px] font-semibold text-ink">{title}</h2>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
