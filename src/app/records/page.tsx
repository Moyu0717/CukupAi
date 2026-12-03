"use client";

import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BottomNav, Card, Pill, PreviewBanner, rm, Loading, ErrorNote, Button, Hero } from "@/components/ui";
import { EmptyLeaves } from "@/components/illustrations";
import { PlusIcon, CloseIcon, CheckIcon } from "@/components/icons";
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
  updateTransaction,
  deleteTransaction,
  createReceivable,
  settleReceivable,
  type Transaction,
  type EventItem,
  type Receivable,
  type PendingAction,
} from "@/lib/client";
import { previewState } from "@/lib/preview";

type Tab = "all" | "confirm" | "owed";

const fmtDay = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" });

// Must match the backend's category set (src/lib/validate.ts); unknown
// categories would be silently saved as "other".
const CATEGORIES = ["food", "transport", "rent", "bills", "shopping", "entertainment", "education", "allowance", "salary", "other"] as const;

// accepts "YYYY-M-D", "D/M/YYYY", "D-M-YYYY"; returns "YYYY-MM-DD" or null
function normalizeDate(raw: string): string | null {
  const m = raw.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$|^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (!m) return null;
  const [y, mo, d] = m[1] ? [Number(m[1]), Number(m[2]), Number(m[3])] : [Number(m[6]), Number(m[5]), Number(m[4])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const dayOffset = (today: string, days: number) => {
  if (!today) return "";
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// strip spaces and thousands separators before parsing typed amounts ("1,000" -> 1000)
const num = (raw: string) => Number(raw.replace(/[\s,]/g, ""));

export default function RecordsPage() {
  return (
    <Fallback>
      <RecordsInner />
    </Fallback>
  );
}

// useSearchParams needs a Suspense boundary during prerendering
function Fallback({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<Loading />}>{children}</Suspense>;
}

function RecordsInner() {
  const { state, previewMode, refresh, loading: appLoading, malay } = useApp();
  const router = useRouter();
  const tabParam = useSearchParams().get("tab");
  const [tab, setTab] = useState<Tab>(tabParam === "confirm" || tabParam === "owed" ? tabParam : "all");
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
      setError(e2.status === 429 ? (malay ? "Terlalu banyak permintaan, cuba lagi sebentar" : "Too many requests, try again in a minute") : e2.message || (malay ? "Tidak dapat sahkan." : "Could not confirm."));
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
      setError(e2.status === 429 ? (malay ? "Terlalu banyak permintaan, cuba lagi sebentar" : "Too many requests, try again in a minute") : e2.message || (malay ? "Tidak dapat abaikan." : "Could not reject."));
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
      setError(e2.status === 429 ? (malay ? "Terlalu banyak permintaan, cuba lagi sebentar" : "Too many requests, try again in a minute") : e2.message || (malay ? "Tidak dapat simulasi." : "Could not simulate."));
    } finally {
      setActionBusy(null);
    }
  };

  // add-transaction form state (inline on the All tab)
  const [type, setType] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("food");
  const [note, setNote] = useState("");
  const [dateMode, setDateMode] = useState<"today" | "yesterday" | "other">("today");
  const [otherDate, setOtherDate] = useState("");
  const [planId, setPlanId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [addErr, setAddErr] = useState("");
  const [dupPending, setDupPending] = useState(false);

  // edit-record sheet state
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editType, setEditType] = useState<"expense" | "income">("expense");
  const [editAmountStr, setEditAmountStr] = useState("");
  const [editNoteStr, setEditNoteStr] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editCategory, setEditCategory] = useState("food");
  const [editErr, setEditErr] = useState("");
  const [editBusy, setEditBusy] = useState(false);

  // delete-confirmation sheet
  const [confirmTx, setConfirmTx] = useState<Transaction | null>(null);

  // receivable sheets
  const [addRecv, setAddRecv] = useState(false);
  const [who, setWho] = useState("");
  const [rAmount, setRAmount] = useState("");
  const [rDate, setRDate] = useState("");
  const [recvErr, setRecvErr] = useState("");
  const [recvBusy, setRecvBusy] = useState(false);
  const [settling, setSettling] = useState<Receivable | null>(null);
  const [settleAmt, setSettleAmt] = useState("");
  const [settleErr, setSettleErr] = useState("");
  const [settleBusy, setSettleBusy] = useState(false);
  const [delBusy, setDelBusy] = useState(false);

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
      setError(e2.message || (malay ? "Tidak dapat muat rekod." : "Could not load records."));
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

  const today = state?.today ?? "";
  const yesterday = dayOffset(today, -1);

  const weekSpent = useMemo(() => {
    const from = dayOffset(today, -6);
    if (!from) return 0;
    return (tx ?? [])
      .filter((t) => t.type === "expense" && t.occurred_on >= from && t.occurred_on <= today)
      .reduce((s, t) => s + t.amount, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tx, today]);

  if (!loaded) return error ? <div className="paper-texture min-h-dvh px-5"><ErrorNote message={error} onRetry={() => void loadAll()} /></div> : <Loading />;

  const plannedEvents = (events ?? []).filter((e) => e.status === "planned");
  const addCategories = type === "income" ? ["allowance", "salary", "other"] : CATEGORIES.filter((c) => !["salary", "allowance"].includes(c));
  const editCategories = editType === "income" ? ["allowance", "salary", "other"] : CATEGORIES.filter((c) => !["salary", "allowance"].includes(c));

  // newest first
  const sortedTx = [...(tx ?? [])].sort((a, b) =>
    b.occurred_on.localeCompare(a.occurred_on) || b.created_at.localeCompare(a.created_at)
  );

  const submitTx = async (e?: FormEvent, force = false) => {
    e?.preventDefault();
    const n = num(amount);
    if (isNaN(n) || n <= 0) return setAddErr(malay ? "Masukkan jumlah yang sah." : "Enter a valid amount.");
    setBusy(true);
    setAddErr("");
    try {
      let occurred_on: string | undefined;
      if (dateMode === "other") {
        const converted = normalizeDate(otherDate);
        if (!converted) {
          setAddErr(malay ? "Tarikh tidak sah, contoh 1/12/2026." : "That date doesn't look right. Try e.g. 1/12/2026.");
          return;
        }
        if (today && converted > today) {
          setAddErr(malay ? "Tarikh itu pada masa hadapan. Gunakan Planner untuk rancangan masa hadapan." : "That date is in the future. Use Planner for future plans.");
          return;
        }
        occurred_on = converted;
      } else if (dateMode === "yesterday") {
        occurred_on = yesterday || undefined;
      } else {
        occurred_on = today || undefined;
      }
      await createTransaction({
        type,
        amount: n,
        category,
        note: note.trim() || undefined,
        occurred_on,
        force,
        event_id: planId ?? undefined,
      });
      setDupPending(false);
      setAmount(""); setNote("");
      setDateMode("today"); setOtherDate("");
      setPlanId(null);
      await loadAll();
      if (!previewMode) void refresh();
    } catch (err) {
      const apiErr = err as Error & { code?: string };
      if (apiErr.code === "possible_duplicate") {
        setDupPending(true);
        setAddErr(malay ? "Anda masukkan ini dalam 10 minit terakhir. Tekan Simpan lagi untuk rekod juga." : "Looks like you entered this in the last 10 minutes. Tap Save anyway to record it.");
      } else {
        setAddErr(apiErr.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const switchType = (t: "expense" | "income") => {
    if (t === type) return;
    setType(t);
    setCategory(t === "income" ? "allowance" : "food");
    setPlanId(null);
    setDupPending(false);
    setAddErr("");
  };

  const openEdit = (t: Transaction) => {
    setEditingTx(t);
    setEditType(t.type);
    setEditAmountStr(String(t.amount));
    setEditNoteStr(t.note ?? "");
    const d = new Date(`${t.occurred_on}T00:00:00`);
    setEditDate(`${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`);
    setEditCategory(t.category);
    setEditErr("");
  };

  const saveEdit = async () => {
    const t = editingTx;
    if (!t || editBusy) return;
    setEditBusy(true);
    setEditErr("");
    try {
      const patch: { amount?: number; category?: string; note?: string | null; occurred_on?: string; type?: "expense" | "income" } = {};
      const amt = num(editAmountStr);
      if (!(amt > 0)) {
        setEditErr(malay ? "Masukkan jumlah yang sah." : "Enter a valid amount.");
        return;
      }
      if (editType !== t.type) patch.type = editType;
      if (amt !== t.amount) patch.amount = amt;
      if (editCategory !== t.category) patch.category = editCategory;
      if ((editNoteStr.trim() || null) !== t.note) patch.note = editNoteStr.trim() || null;
      const converted = normalizeDate(editDate);
      if (!converted) {
        setEditErr(malay ? "Tarikh tidak sah, contoh 1/12/2026." : "That date doesn't look right. Try e.g. 1/12/2026.");
        return;
      }
      if (today && converted > today) {
        setEditErr(malay ? "Tarikh itu pada masa hadapan. Gunakan Planner untuk rancangan masa hadapan." : "That date is in the future. Use Planner for future plans.");
        return;
      }
      if (converted !== t.occurred_on) patch.occurred_on = converted;
      if (Object.keys(patch).length === 0) {
        setEditingTx(null);
        return;
      }
      if (!previewMode) await updateTransaction(t.id, patch);
      setEditingTx(null);
      await loadAll();
      if (!previewMode) void refresh();
    } catch {
      setEditErr(malay ? "Tidak dapat simpan. Cuba lagi." : "Couldn't save. Try again.");
    } finally {
      setEditBusy(false);
    }
  };

  const removeTx = async (t: Transaction) => {
    setDelBusy(true);
    try {
      if (!previewMode) await deleteTransaction(t.id);
      await loadAll();
      setConfirmTx(null);
      if (!previewMode) void refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : (malay ? "Tidak dapat padam." : "Could not delete."));
    } finally {
      setDelBusy(false);
    }
  };

  const submitRecv = async (e?: FormEvent) => {
    e?.preventDefault();
    const n = num(rAmount);
    if (!who.trim()) return setRecvErr(malay ? "Siapa berhutang kepada anda?" : "Who owes you?");
    if (isNaN(n) || n <= 0) return setRecvErr(malay ? "Masukkan jumlah yang sah." : "Enter a valid amount.");
    setRecvBusy(true);
    setRecvErr("");
    try {
      if (!previewMode) await createReceivable({ who: who.trim(), amount: n, expected_date: rDate || undefined });
      setAddRecv(false);
      setWho(""); setRAmount(""); setRDate("");
      await loadAll();
    } catch (err) {
      setRecvErr(err instanceof Error ? err.message : (malay ? "Tidak dapat simpan." : "Could not save."));
    } finally {
      setRecvBusy(false);
    }
  };

  const submitSettle = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!settling) return;
    setSettleBusy(true);
    setSettleErr("");
    try {
      const amt = settleAmt.trim() === "" ? undefined : num(settleAmt);
      if (amt != null && (isNaN(amt) || amt <= 0)) throw new Error(malay ? "Masukkan jumlah yang sah, atau kosongkan untuk penyelesaian penuh." : "Enter a valid amount, or leave empty for full settlement.");
      if (!previewMode) await settleReceivable(settling.id, amt);
      setSettling(null);
      setSettleAmt("");
      await loadAll();
      if (!previewMode) void refresh();
    } catch (err) {
      setSettleErr(err instanceof Error ? err.message : (malay ? "Tidak dapat rekod." : "Could not settle."));
    } finally {
      setSettleBusy(false);
    }
  };

  const pendingRecv = (recvs ?? []).filter((r) => r.status === "pending");
  const pendingTotal = pendingRecv.reduce((s, r) => s + (r.amount - r.received), 0);
  const showBank = (pending ?? []).length > 0 && (tab === "all" || tab === "confirm");
  const chip = (selected: boolean, income: boolean) =>
    `rounded-full px-3 py-1.5 text-[12px] font-medium capitalize transition-all ${selected ? (income ? "bg-forest-deep text-cream" : "bg-forest text-cream") : "bg-sand/70 text-ink-soft"}`;

  return (
    <div className="paper-texture min-h-dvh pb-28">
      <div className="mx-auto max-w-md px-5 pt-safe pt-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-[26px] font-semibold text-ink">{malay ? "Rekod" : "Records"}</h1>
            <p className="mt-0.5 text-[13px] text-ink-soft">
              {malay ? `Minggu ini anda belanjakan ${rm(weekSpent)}.` : `This week you spent ${rm(weekSpent)}.`}
            </p>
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
          {([
            ["all", malay ? "Semua" : "All"],
            ["confirm", malay ? `Perlu sahkan · ${(pending ?? []).length}` : `To confirm · ${(pending ?? []).length}`],
            ["owed", malay ? "Hutang kepada anda" : "Owed to you"],
          ] as [Tab, string][]).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex-1 rounded-lg py-2 text-[13px] font-semibold transition-all duration-200 ${
                tab === key ? "bg-card text-forest shadow-card" : "text-ink-soft hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && <p className="mt-2 text-[12.5px] text-risk">{error}</p>}

        {/* ── From bank alerts (To confirm; part 2 moves this out) ── */}
        {!previewMode && (tab === "all" || tab === "confirm") && (
          <button
            onClick={() => void simulateAlert()}
            disabled={actionBusy === "simulate"}
            className="mt-4 px-1 text-[12px] text-forest underline disabled:opacity-40"
          >
            {malay ? "Simulasi amaran bank" : "Simulate a bank alert"}
          </button>
        )}
        {showBank && (
          <div className="mt-4 animate-fade">
            <div className="flex items-baseline justify-between px-1">
              <p className="text-[14px] font-semibold text-ink">{malay ? "Dari amaran bank" : "From bank alerts"}</p>
              <p className="text-[11px] text-ink-soft">{malay ? "Disimpan hanya selepas anda sahkan" : "Saved only after you confirm"}</p>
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
                      aria-label={`${malay ? "Abaikan" : "Reject"} ${note}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:text-risk disabled:opacity-40"
                    >
                      <CloseIcon size={16} />
                    </button>
                    <button
                      onClick={() => void confirmPending(a)}
                      disabled={actionBusy === a.id}
                      aria-label={`${malay ? "Sahkan" : "Confirm"} ${note}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-forest text-cream transition-all active:scale-95 disabled:opacity-40"
                    >
                      <CheckIcon size={16} className="text-white" />
                    </button>
                  </div>
                );
              })}
            </div>
            {tab === "confirm" && error && <p className="mt-2 text-[12.5px] text-risk">{error}</p>}
          </div>
        )}
        {tab === "confirm" && (pending ?? []).length === 0 && (
          <Card className="mt-4 px-4 py-8 text-center text-[13px] text-ink-soft">
            {malay ? "Tiada apa-apa untuk disahkan." : "Nothing to confirm."}
          </Card>
        )}

        {/* ── All ── */}
        {tab === "all" && (
          <div className="mt-4 space-y-2 animate-fade">
            <Card className="px-4 py-4">
              <form onSubmit={(e) => void submitTx(e, dupPending)}>
                <div className="flex gap-2">
                  {(["expense", "income"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => switchType(t)}
                      className={`flex-1 rounded-full py-2.5 text-[13px] font-semibold capitalize transition-all ${
                        type === t ? "bg-forest text-cream" : "bg-sand/70 text-ink-soft"
                      }`}
                    >
                      {malay ? (t === "expense" ? "Perbelanjaan" : "Pendapatan") : t}
                    </button>
                  ))}
                </div>
                <input
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => { setAmount(e.target.value); setDupPending(false); setAddErr(""); }}
                  placeholder={malay ? "Jumlah dalam RM" : "Amount in RM"}
                  className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[18px] font-semibold focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
                <input
                  value={note}
                  onChange={(e) => { setNote(e.target.value); setDupPending(false); setAddErr(""); }}
                  placeholder={malay ? "Nota (pilihan)" : "Note (optional)"}
                  className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14px] focus:border-forest focus:outline-none"
                />
                <p className="mt-3 text-[12px] font-semibold text-ink-soft">{malay ? "Tarikh" : "Date"}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {([
                    ["today", malay ? "Hari ini" : "Today"],
                    ["yesterday", malay ? "Semalam" : "Yesterday"],
                    ["other", malay ? "Tarikh lain" : "Other date"],
                  ] as [typeof dateMode, string][]).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => { setDateMode(key); setDupPending(false); setAddErr(""); }}
                      className={chip(dateMode === key, type === "income")}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {dateMode === "other" && (
                  <>
                    <input
                      value={otherDate}
                      onChange={(e) => { setOtherDate(e.target.value); setDupPending(false); setAddErr(""); }}
                      placeholder={malay ? "cth. 1/12/2026" : "e.g. 1/12/2026"}
                      className="mt-2 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14px] focus:border-forest focus:outline-none"
                    />
                    <p className="mt-1 text-[11.5px] text-ink-soft/80">{malay ? "cth. 1/12/2026" : "e.g. 1/12/2026"}</p>
                  </>
                )}
                <p className="mt-3 text-[12px] font-semibold text-ink-soft">{malay ? "Kategori" : "Category"}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {addCategories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => { setCategory(c); setDupPending(false); setAddErr(""); }}
                      className={chip(category === c, type === "income")}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                {type === "expense" && plannedEvents.length > 0 && (
                  <>
                    <p className="mt-3 text-[12px] font-semibold text-ink-soft">
                      {malay ? "Adakah ini untuk rancangan? (pilihan)" : "Is this for a plan? (optional)"}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <button type="button" onClick={() => { setPlanId(null); setDupPending(false); setAddErr(""); }} className={chip(planId === null, false)}>
                        {malay ? "Tidak" : "No"}
                      </button>
                      {plannedEvents.map((p) => (
                        <button key={p.id} type="button" onClick={() => { setPlanId(p.id); setDupPending(false); setAddErr(""); }} className={chip(planId === p.id, false)}>
                          {p.name}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-ink-soft/80">
                      {malay ? "Memilih rancangan mengelakkan wang ini dikira dua kali." : "Picking the plan stops the money being counted twice."}
                    </p>
                  </>
                )}
                {addErr && <p className="mt-2.5 text-[12.5px] leading-relaxed text-risk">{addErr}</p>}
                <Button type="submit" className="mt-3 w-full" disabled={busy}>
                  {busy
                    ? (malay ? "Menyimpan…" : "Saving…")
                    : dupPending
                      ? (malay ? "Simpan juga" : "Save anyway")
                      : type === "income"
                        ? (malay ? "Tambah pendapatan" : "Add income")
                        : (malay ? "Tambah" : "Add")}
                </Button>
              </form>
            </Card>

            <p className="px-1 pt-2 text-[14px] font-semibold text-ink">{malay ? "Terbaru" : "Recent"}</p>
            {sortedTx.length === 0 && (
              <Card className="px-4 py-8 text-center">
                <EmptyLeaves className="mx-auto w-36" />
                <p className="mt-1 text-[13px] text-ink-soft">{malay ? "Belum ada rekod." : "Nothing recorded yet."}</p>
              </Card>
            )}
            {sortedTx.map((t, i) => (
              <div key={t.id} onClick={() => openEdit(t)} className="cursor-pointer">
                <Card className="flex items-center gap-3 px-4 py-3" delay={Math.min(i * 30, 200)}>
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[14px] font-bold ${
                      t.type === "income" ? "bg-sage-soft text-forest" : "bg-sand text-warn"
                    }`}
                    aria-hidden
                  >
                    {(t.category[0] ?? "").toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-ink">{t.note || t.category}</p>
                    <p className="text-[11.5px] text-ink-soft">{fmtDay(t.occurred_on)}</p>
                  </div>
                  <span className={`shrink-0 text-[14px] font-semibold ${t.type === "income" ? "text-forest" : "text-ink"}`}>
                    {t.type === "income" ? "+" : "−"} {rm(t.amount)}
                  </span>
                  <button
                    onClick={(e) => { e.stopPropagation(); setConfirmTx(t); }}
                    disabled={delBusy}
                    aria-label={`${malay ? "Padam" : "Delete"} ${t.note || t.category}`}
                    className="shrink-0 text-[12px] font-medium text-ink-soft/70 transition-colors hover:text-risk disabled:opacity-40"
                  >
                    ✕
                  </button>
                </Card>
              </div>
            ))}
          </div>
        )}

        {/* ── Owed to you (receivables; part 2 reworks this) ── */}
        {tab === "owed" && (
          <div className="mt-4 space-y-2.5 animate-fade">
            <Card className="flex items-center justify-between px-4 py-3">
              <div>
                <p className="text-[13px] font-semibold text-ink">{malay ? "Jumlah tertunggak" : "Pending total"}</p>
                <p className="text-[11.5px] text-ink-soft">{malay ? "Belum dikira sebagai tunai" : "Not counted as cash yet"}</p>
              </div>
              <span className="text-[16px] font-semibold text-warn">{rm(pendingTotal)}</span>
            </Card>

            {pendingRecv.length === 0 && (
              <Card className="px-4 py-8 text-center text-[13px] text-ink-soft">
                {malay ? "Tiada tertunggak — semua sudah selesai." : "Nothing pending — everyone settled up."}
              </Card>
            )}
            {pendingRecv.map((r, i) => {
              const outstanding = r.amount - r.received;
              return (
                <Card key={r.id} className="p-4" delay={i * 40}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[14.5px] font-semibold text-ink">{r.who}</p>
                      <p className="mt-0.5 text-[12px] text-ink-soft">
                        {r.expected_date ? (malay ? `Dijangka ${fmtDay(r.expected_date)}` : `Expected ${fmtDay(r.expected_date)}`) : (malay ? "Tiada tarikh dijangka" : "No expected date")}
                        {r.received > 0 && ` · ${malay ? "diterima" : "received"} ${rm(r.received)} ${malay ? "daripada" : "of"} ${rm(r.amount)}`}
                      </p>
                    </div>
                    <span className="shrink-0 text-[15px] font-semibold text-ink">{rm(outstanding)}</span>
                  </div>
                  <div className="mt-3">
                    <button
                      onClick={() => { setSettling(r); setSettleAmt(String(outstanding)); }}
                      className="w-full rounded-full bg-forest py-2.5 text-[13px] font-semibold text-cream transition-all active:scale-[0.98]"
                    >
                      {malay ? "Rekod pembayaran balik" : "Record repayment"}
                    </button>
                  </div>
                </Card>
              );
            })}

            <Button className="mt-1 w-full" variant="soft" onClick={() => { setAddRecv(true); setRecvErr(""); }}>
              <PlusIcon size={16} /> {malay ? "Tambah wang yang berhutang kepada anda" : "Add money owed to you"}
            </Button>
          </div>
        )}
      </div>

      {/* edit record sheet */}
      {editingTx && (
        <Sheet title={malay ? "Sunting rekod" : "Edit record"} onClose={() => setEditingTx(null)}>
          <div className="flex gap-2">
            {(["expense", "income"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => { setEditType(t); setEditCategory(t === "income" ? "allowance" : "food"); }}
                className={`flex-1 rounded-full py-2.5 text-[13px] font-semibold capitalize transition-all ${
                  editType === t ? "bg-forest text-cream" : "bg-sand/70 text-ink-soft"
                }`}
              >
                {malay ? (t === "expense" ? "Perbelanjaan" : "Pendapatan") : t}
              </button>
            ))}
          </div>
          <input
            autoFocus
            inputMode="decimal"
            value={editAmountStr}
            onChange={(e) => setEditAmountStr(e.target.value)}
            placeholder={malay ? "Jumlah dalam RM" : "Amount in RM"}
            className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[18px] font-semibold focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
          />
          <input
            value={editNoteStr}
            onChange={(e) => setEditNoteStr(e.target.value)}
            placeholder={malay ? "Nota (pilihan)" : "Note (optional)"}
            className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14px] focus:border-forest focus:outline-none"
          />
          <input
            value={editDate}
            onChange={(e) => setEditDate(e.target.value)}
            placeholder={malay ? "cth. 1/12/2026" : "e.g. 1/12/2026"}
            className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14px] focus:border-forest focus:outline-none"
          />
          <p className="mt-3 text-[12px] font-semibold text-ink-soft">{malay ? "Kategori" : "Category"}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {editCategories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setEditCategory(c)}
                className={chip(editCategory === c, editType === "income")}
              >
                {c}
              </button>
            ))}
          </div>
          {editErr && <p className="mt-2.5 text-[12.5px] leading-relaxed text-risk">{editErr}</p>}
          <Button
            className="mt-3 w-full"
            disabled={editBusy}
            onClick={() => void saveEdit()}
          >
            {editBusy ? (malay ? "Menyimpan…" : "Saving…") : (malay ? "Simpan perubahan" : "Save changes")}
          </Button>
          <button
            onClick={() => setEditingTx(null)}
            className="mt-2 w-full py-2 text-[13.5px] font-semibold text-ink-soft transition-colors hover:text-ink"
          >
            {malay ? "Batal" : "Cancel"}
          </button>
          <button
            onClick={() => { setConfirmTx(editingTx); setEditingTx(null); }}
            disabled={delBusy}
            className="w-full py-2 text-[13.5px] font-semibold text-risk transition-colors hover:opacity-80 disabled:opacity-40"
          >
            {malay ? "Padam" : "Delete"}
          </button>
        </Sheet>
      )}

      {/* add receivable sheet */}
      {addRecv && (
        <Sheet title={malay ? "Wang yang berhutang kepada anda" : "Money owed to you"} onClose={() => setAddRecv(false)}>
          <form onSubmit={(e) => void submitRecv(e)}>
            <input
              autoFocus
              value={who}
              onChange={(e) => setWho(e.target.value)}
              placeholder={malay ? "Daripada siapa, cth. Ali" : "From whom, e.g. Ali"}
              className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
            />
            <input
              inputMode="decimal"
              value={rAmount}
              onChange={(e) => setRAmount(e.target.value)}
              placeholder={malay ? "Jumlah dalam RM" : "Amount in RM"}
              className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[16px] font-semibold focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
            />
            <input
              type="date"
              value={rDate}
              onChange={(e) => setRDate(e.target.value)}
              className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14px] text-ink focus:border-forest focus:outline-none"
            />
            <p className="mt-2 text-[11.5px] leading-relaxed text-ink-soft/80">
              {malay
                ? "Wang ini kekal tertunggak — ia hanya menjadi tunai apabila anda rekod pembayaran balik."
                : "This money stays pending — it only becomes cash when you record the repayment."}
            </p>
            {recvErr && <p className="mt-2.5 text-[12.5px] text-risk">{recvErr}</p>}
            <Button type="submit" className="mt-3 w-full" disabled={recvBusy}>
              {recvBusy ? (malay ? "Menyimpan…" : "Saving…") : (malay ? "Tambah" : "Add")}
            </Button>
          </form>
        </Sheet>
      )}

      {/* settle sheet */}
      {settling && (
        <Sheet title={`${malay ? "Pembayaran balik daripada" : "Repayment from"} ${settling.who}`} onClose={() => setSettling(null)}>
          <form onSubmit={(e) => void submitSettle(e)}>
            <p className="text-[13px] text-ink-soft">
              {malay ? "Tertunggak:" : "Outstanding:"} <span className="font-semibold text-ink">{rm(settling.amount - settling.received)}</span>
            </p>
            <input
              autoFocus
              inputMode="decimal"
              value={settleAmt}
              onChange={(e) => setSettleAmt(e.target.value)}
              placeholder={malay ? "Jumlah diterima (kosong = penuh)" : "Amount received (empty = full)"}
              className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[16px] font-semibold focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
            />
            {settleErr && <p className="mt-2.5 text-[12.5px] text-risk">{settleErr}</p>}
            <Button type="submit" className="mt-3 w-full" disabled={settleBusy}>
              {settleBusy ? (malay ? "Menyimpan…" : "Saving…") : (malay ? "Rekod pembayaran balik" : "Record repayment")}
            </Button>
          </form>
        </Sheet>
      )}

      {/* delete-transaction confirm sheet */}
      {confirmTx && (
        <Sheet title={malay ? "Padam rekod ini?" : "Delete this record?"} onClose={() => setConfirmTx(null)}>
          <p className="text-[13.5px] leading-relaxed text-ink-soft">
            {confirmTx.note || confirmTx.category} · {confirmTx.type === "income" ? "+" : "−"} {rm(confirmTx.amount)}{" "}
            {malay ? "pada" : "on"} {fmtDay(confirmTx.occurred_on)}. {malay ? "Ini tidak boleh diundur." : "This cannot be undone."}
          </p>
          <Button className="mt-3 w-full" variant="danger" disabled={delBusy} onClick={() => void removeTx(confirmTx)}>
            {delBusy ? (malay ? "Memadam…" : "Deleting…") : (malay ? "Padam" : "Delete")}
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
