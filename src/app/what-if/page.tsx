"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BottomNav, Card, Loading, rm, PreviewBanner } from "@/components/ui";
import { SegTabs } from "@/components/SegTabs";
import { PageHeader } from "@/components/PageHeader";
import { BalanceAreaChart, EmptyLeaves } from "@/components/illustrations";
import { InfoCircleIcon, ShoppingBagIcon } from "@/components/icons";
import { useApp } from "@/lib/app-shell";
import { fetchWhatIf, fetchRewind, fetchTransactions, type WhatIfResponse, type Rewind, type Transaction } from "@/lib/client";
import { previewWhatIf } from "@/lib/preview";

const fmtDay = (d: string | null) =>
  d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" }) : null;

const money = (v: number) => (v < 0 ? "−RM" : "RM") + Math.abs(v).toFixed(2);
const parseAmount = (s: string) => Number(s.replace(/[\s,]/g, ""));

const previewRewind = (amount: number): Rewind => {
  const side = (safe_to_spend: number): Rewind["actual"] => ({
    safe_to_spend,
    end_balance: 0,
    risk_date: null,
    shortfall_date: null,
    allowance_today: 0,
  });
  return {
    count: 1,
    amount,
    actual: side(7.63),
    rewound: side(7.63 + amount),
    extra_days_covered: 0,
    transactions: [],
  };
};

export default function WhatIfPage() {
  return (
    <Suspense fallback={<Loading label="Preparing scenarios…" />}>
      <WhatIfInner />
    </Suspense>
  );
}

// useSearchParams needs a Suspense boundary during prerendering
function WhatIfInner() {
  const { state, loading: appLoading, malay, previewMode } = useApp();
  const router = useRouter();
  const tabParam = useSearchParams().get("tab");
  const [tab, setTab] = useState<"buy" | "past">(tabParam === "past" ? "past" : "buy");
  useEffect(() => {
    if (tabParam === "buy" || tabParam === "past") setTab(tabParam);
  }, [tabParam]);

  // the Past tab needs more history than the 20 transactions in the state payload
  const [pastTxs, setPastTxs] = useState<Transaction[] | null>(null);
  useEffect(() => {
    if (tab !== "past" || previewMode || appLoading) return;
    let alive = true;
    fetchTransactions()
      .then((r) => {
        if (alive) setPastTxs(r.transactions);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [tab, previewMode, appLoading]);

  // signed-out visitors (not preview mode) get the sign-in flow, like records/planner
  useEffect(() => {
    if (!previewMode && !appLoading && !state) router.replace("/welcome");
  }, [previewMode, appLoading, state, router]);

  if (!state) return <Loading label="Preparing scenarios…" />;

  return (
    <div className="paper-texture min-h-dvh pb-28">
      <div className="mx-auto max-w-md px-5 pt-safe pt-4">
        <PageHeader
          title={malay ? "Bagaimana jika" : "What-if"}
          subtitle={malay ? "Cuba dulu sebelum berbelanja. Tiada apa-apa disimpan." : "Try it before you spend it. Nothing is saved."}
          src="/assets/cukup/whatif-paths.webp"
          alt="Two branching paths with wooden signs: one smooth, one rocky"
        />
        {previewMode && <PreviewBanner />}

        <SegTabs<"buy" | "past">
          value={tab}
          onChange={setTab}
          tabs={[
            { key: "buy", label: malay ? "Jika saya beli" : "If I buy" },
            { key: "past", label: malay ? "Jika saya tak beli" : "If I hadn't bought" },
          ]}
        />

        <div className="mt-4 space-y-3">
          {tab === "buy" ? <Future /> : <Past txs={previewMode ? state.transactions : (pastTxs ?? state.transactions)} />}
        </div>

        <div className="mt-4">
          <EmptyLeaves className="mx-auto w-36 opacity-80" />
        </div>
      </div>
      <BottomNav />
    </div>
  );
}

const QUICK = [10, 20, 50, 100];

function Future() {
  const { state, previewMode, loading: appLoading, malay } = useApp();
  const [amount, setAmount] = useState("100");
  const [onTime, setOnTime] = useState(false);
  const [result, setResult] = useState<WhatIfResponse | null>(null);
  const [error, setError] = useState("");
  // a slow older request must not overwrite the result of a newer one
  const reqId = useRef(0);
  const parsed = parseAmount(amount);

  useEffect(() => {
    if (appLoading) return;
    if (!(parsed >= 0)) return;
    const id = ++reqId.current;
    const t = setTimeout(() => {
      const work = previewMode ? Promise.resolve(previewWhatIf(parsed, onTime)) : fetchWhatIf(parsed, onTime);
      work
        .then((res) => {
          if (reqId.current === id) {
            setResult(res);
            setError("");
          }
        })
        .catch((err) => {
          if (reqId.current === id) {
            setResult(null);
            setError(err instanceof Error ? err.message : "Simulation failed.");
          }
        });
    }, 400);
    return () => clearTimeout(t);
  }, [parsed, onTime, previewMode, appLoading]);

  const payday = result ? fmtDay(result.baseline.days[result.baseline.days.length - 1].date) : null;
  const hasReceivables = (state?.receivables.length ?? 0) > 0;

  return (
    <>
      <div className="glass rounded-[22px] p-3.5">
        <div className="flex items-center gap-3">
          <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[14px] bg-butter text-forest-deep" aria-hidden>
            <ShoppingBagIcon size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-ink-soft">{malay ? "Bagaimana jika saya beli ini hari ini?" : "What if I buy this today?"}</p>
            <div className="flex items-center">
              <span className="mr-1.5 text-[16px] font-bold text-ink">RM</span>
              <input
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full border-0 bg-transparent p-0 text-[26px] font-extrabold text-ink outline-none"
              />
            </div>
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {QUICK.map((q) => (
            <button
              key={q}
              onClick={() => setAmount(String(q))}
              className={`flex h-8 items-center justify-center rounded-full px-3.5 text-[13px] font-semibold transition-all ${
                parsed === q ? "bg-night text-white" : "bg-card text-ink hover:opacity-80"
              }`}
            >
              RM{q}
            </button>
          ))}
        </div>
      </div>

      {hasReceivables && (
        <label className="flex cursor-pointer items-center gap-2.5 px-1">
          <input
            type="checkbox"
            checked={onTime}
            onChange={(e) => setOnTime(e.target.checked)}
            className="h-4 w-4 accent-forest"
          />
          <span className="text-[13px] text-ink">{malay ? "Anggap orang yang berhutang bayar balik tepat masa" : "Count money friends owe me as paid on time"}</span>
        </label>
      )}

      {error && <p className="text-[12.5px] text-risk">{error}</p>}

      {result && (
        <div className="space-y-3 animate-fade">
          {result.baseline.shortfall_date && (
            <p className="px-1 text-[12px] text-warn">{malay ? "Anda sudah tak cukup duit walaupun sebelum pembelian ini." : "You're already short before this purchase."}</p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Card className={`p-4 ${result.baseline.min_balance < 0 ? "bg-risk-bg" : "bg-[#eef3e4]"}`}>
              <p className="text-[12px] font-semibold text-forest">{malay ? "Tak beli" : "If I skip it"}</p>
              <p className={`mt-1.5 text-[22px] font-semibold ${result.baseline.min_balance < 0 ? "text-risk" : "text-ink"}`}>
                {money(result.baseline.min_balance)}
              </p>
              <p className="text-[11px] text-ink-soft">{malay ? `Paling rendah sebelum ${payday}` : `Lowest point before ${payday}`}</p>
            </Card>
            <Card className={`p-4 ${result.simulated.min_balance < 0 ? "bg-risk-bg" : "bg-butter"}`} delay={60}>
              <p className="text-[12px] font-semibold text-forest">{malay ? "Beli" : "If I buy it"}</p>
              <p className={`mt-1.5 text-[22px] font-semibold ${result.simulated.min_balance < 0 ? "text-risk" : "text-ink"}`}>
                {money(result.simulated.min_balance)}
              </p>
              <p className="text-[11px] text-ink-soft">{malay ? `Paling rendah sebelum ${payday}` : `Lowest point before ${payday}`}</p>
            </Card>
          </div>

          {result.simulated.shortfall_date ? (
            <div className="px-1">
              <p className="text-[15px] font-semibold text-risk">
                {malay ? `Duit anda akan habis pada ${fmtDay(result.simulated.shortfall_date)}` : `You'd run short on ${fmtDay(result.simulated.shortfall_date)}`}
              </p>
              <p className="mt-0.5 text-[13px] text-ink-soft">
                {malay ? `Menjelang ${payday} anda akan kurang ${money(Math.abs(result.simulated.min_balance))}.` : `You'd be ${money(Math.abs(result.simulated.min_balance))} short before ${payday}.`}
              </p>
            </div>
          ) : (
            <div className="px-1">
              <p className="text-[15px] font-semibold text-forest">{malay ? "Anda masih okay" : "You'll still be OK"}</p>
              <p className="mt-0.5 text-[13px] text-ink-soft">
                {malay ? `Titik terendah anda sebelum ${payday} masih ${money(result.simulated.min_balance)}.` : `Your lowest point before ${payday} is still ${money(result.simulated.min_balance)}.`}
              </p>
            </div>
          )}

          <Card className="p-4">
            <div className="relative">
              <BalanceAreaChart
                days={result.baseline.days}
                riskDate={result.baseline.risk_date}
                shortfallDate={result.baseline.shortfall_date}
                className="h-24 w-full opacity-40"
              />
              <BalanceAreaChart
                days={result.simulated.days}
                riskDate={result.simulated.risk_date}
                shortfallDate={result.simulated.shortfall_date}
                className="absolute inset-0 h-24 w-full"
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-ink-soft">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 rounded bg-forest" aria-hidden /> {malay ? "Tak beli" : "If I skip it"}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 rounded bg-warn" aria-hidden /> {malay ? "Beli" : "If I buy it"}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 rounded bg-risk" aria-hidden /> {malay ? "RM0 (tiada duit)" : "Below RM0"}
              </span>
            </div>
            <div className="mt-1.5 flex justify-between text-[10.5px] text-ink-soft">
              <span>{malay ? "Hari ini" : "Today"}</span>
              <span>{payday}</span>
            </div>
          </Card>
        </div>
      )}

      <p className="flex items-center gap-1.5 px-1 text-[11.5px] text-ink-soft">
        <InfoCircleIcon size={14} className="shrink-0" aria-hidden />
        {malay ? "Simulasi sahaja. Rekod anda tidak berubah." : "Simulation only. Your records won't change."}
      </p>
    </>
  );
}

function Past({ txs }: { txs: Transaction[] }) {
  const { previewMode, malay } = useApp();
  const [result, setResult] = useState<Rewind | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pick = useCallback(
    (t: Transaction) => {
      setPicked(t.id);
      setBusy(true);
      setError("");
      const work = previewMode ? Promise.resolve(previewRewind(t.amount)) : fetchRewind({ transaction_id: t.id });
      work
        .then(setResult)
        .catch((err) => setError(err instanceof Error ? err.message : "Could not rewind. Try again."))
        .finally(() => setBusy(false));
    },
    [previewMode],
  );

  const expenses = txs.filter((t) => t.type === "expense").slice(0, 30);

  return (
    <>
      {result && (
        <div className="animate-fade rounded-[20px] bg-butter p-4">
          <p className="text-[18px] font-semibold text-ink">{malay ? `Tanpanya anda ada ${money(result.amount)} lagi` : `Without it you'd have ${money(result.amount)} more`}</p>
          <p className="mt-1 text-[13px] text-ink">
            {malay ? `Selamat dibelanja: ${rm(result.actual.safe_to_spend)} → ${rm(result.rewound.safe_to_spend)}` : `Safe to spend: ${rm(result.actual.safe_to_spend)} → ${rm(result.rewound.safe_to_spend)}`}
          </p>
          {result.extra_days_covered > 0 && (
            <p className="mt-1 text-[13px] text-ink-soft">
              {malay ? `Itu ${result.extra_days_covered} hari lagi perbelanjaan biasa.` : `That's ${result.extra_days_covered} more day${result.extra_days_covered === 1 ? "" : "s"} of normal spending.`}
            </p>
          )}
        </div>
      )}

      <p className="px-1 text-[13px] text-ink-soft">
        {malay ? "Pilih sesuatu yang anda sudah beli untuk lihat berapa lebih baik jika tak beli." : "Pick something you already bought to see how much better off you'd be without it."}
      </p>

      <Card className="p-3.5">
        <p className="text-[12px] font-semibold text-ink-soft">{malay ? "Ketik sesuatu yang anda beli" : "Tap something you bought"}</p>
        {busy && <p className="mt-2 text-[13px] text-ink-soft">Looking back…</p>}
        {error && <p className="mt-2 text-[13px] text-risk">{error}</p>}
        {expenses.length === 0 && !busy && <p className="mt-2 text-[13px] text-ink-soft">{malay ? "Belum ada perbelanjaan." : "No expenses yet."}</p>}
        <div className="mt-1">
          {expenses.map((t) => (
            <button
              key={t.id}
              onClick={() => pick(t)}
              className={`flex min-h-[44px] w-full items-center justify-between gap-3 border-b border-line py-2 text-left last:border-b-0 ${
                picked === t.id ? "bg-sage-soft/60 px-2" : ""
              }`}
            >
              <span className="min-w-0 flex-1 truncate text-[13.5px] text-ink">
                {fmtDay(t.occurred_on)}  {t.note ?? t.category}
              </span>
              <span className="shrink-0 text-[13.5px] font-semibold text-risk">−{money(t.amount)}</span>
            </button>
          ))}
        </div>
      </Card>

      <p className="flex items-center gap-1.5 px-1 text-[11.5px] text-ink-soft">
        <InfoCircleIcon size={14} className="shrink-0" aria-hidden />
        {malay ? "Simulasi sahaja. Rekod anda tidak berubah." : "Simulation only. Your records won't change."}
      </p>
    </>
  );
}
