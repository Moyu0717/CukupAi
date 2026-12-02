"use client";

import { useCallback, useEffect, useState } from "react";
import { BottomNav, Card, Pill, PreviewBanner, rm, Loading, ErrorNote, Button, Hero } from "@/components/ui";
import { BalanceAreaChart, EmptyLeaves } from "@/components/illustrations";
import { AlertIcon, CheckIcon, CloseIcon, AlertIcon as AlertTri, CartIcon, EditIcon } from "@/components/icons";
import { useApp } from "@/lib/app-shell";
import { fetchWhatIf, type WhatIfResponse } from "@/lib/client";
import { previewWhatIf } from "@/lib/preview";
import RewindCard from "@/components/RewindCard";

const fmtDay = (d: string | null) =>
  d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" }) : null;

const QUICK = [50, 100, 150, 200];

export default function WhatIfPage() {
  const { state, previewMode, refresh, loading: appLoading, malay } = useApp();
  const [amount, setAmount] = useState("100.00");
  const [result, setResult] = useState<{ onTime: WhatIfResponse; delayed: WhatIfResponse } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = useCallback(async () => {
    const n = Number(amount);
    if (isNaN(n) || n < 0) return setError("Enter a valid amount.");
    setBusy(true);
    setError("");
    try {
      const onTime = previewMode ? previewWhatIf(n, true) : await fetchWhatIf(n, true);
      const delayed = previewMode ? previewWhatIf(n, false) : await fetchWhatIf(n, false);
      setResult({ onTime, delayed });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed.");
    } finally {
      setBusy(false);
    }
  }, [amount, previewMode]);

  // run after mount — but only once the app shell has restored the session,
  // otherwise the first simulations fire without the token and show auth errors
  useEffect(() => {
    if (previewMode || !appLoading) void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appLoading, previewMode]);

  if (!state) return <Loading label="Preparing scenarios…" />;
  if (error && !result)
    return <div className="paper-texture min-h-dvh px-5"><ErrorNote message={error} onRetry={() => void run()} /></div>;

  const baseline = result?.onTime.baseline ?? state.lifeline;

  return (
    <div className="paper-texture min-h-dvh pb-28">
      <div className="mx-auto max-w-md px-5 pt-safe pt-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-[26px] font-semibold text-ink">{malay ? "Bagaimana jika" : "What-if"}</h1>
            <p className="mt-0.5 text-[13px] text-ink-soft">Explore before you spend.</p>
          </div>
        </div>

        <Hero
          src="/assets/cukup/whatif-paths.webp"
          alt="Two branching paths with wooden signs: one smooth, one rocky"
          height={185}
          tint="#F8ECDD"
          position="center 60%"
        />
        {previewMode && <div className="-mt-4 relative z-10"><PreviewBanner /></div>}

        {/* big input card */}
        <Card className="mt-4 p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sand text-warn" aria-hidden>
              <CartIcon size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-ink">What if I buy this?</p>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="text-[15px] font-semibold text-ink-soft">RM</span>
                <input
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-32 border-b-2 border-line bg-transparent pb-0.5 text-[26px] font-semibold text-ink focus:border-forest focus:outline-none"
                />
              </div>
            </div>
            <EditIcon size={17} className="shrink-0 text-ink-soft" aria-hidden />
          </div>
          <div className="mt-3 flex gap-1.5">
            {QUICK.map((q) => (
              <button
                key={q}
                onClick={() => setAmount(`${q}.00`)}
                className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition-all ${
                  Number(amount) === q ? "bg-forest text-white" : "bg-sand text-ink-soft hover:text-ink"
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </Card>

        {/* scenario toggle — display only; both scenarios are simulated */}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <span className="flex items-center justify-center gap-2 rounded-full bg-forest py-2.5 text-[13px] font-semibold text-cream shadow-card">
            <CheckIcon size={15} /> Repayment on time
          </span>
          <span className="flex items-center justify-center gap-2 rounded-full bg-[#d9a099] py-2.5 text-[13px] font-semibold text-[#7c3a33] shadow-card">
            <CloseIcon size={15} /> Repayment delayed
          </span>
        </div>

        <Button className="mt-3 w-full" onClick={() => void run()} disabled={busy}>
          {busy ? "Simulating…" : "Run simulation"}
        </Button>
        {error && <p className="mt-2 text-center text-[12.5px] text-risk">{error}</p>}

        {/* scenario comparison — risk derived from actual results, not scenario name */}
        {result && (
          <div className="mt-4 space-y-3 animate-fade">
            <div className="grid grid-cols-2 gap-3">
              <Card className="bg-[#eef3e4] p-4">
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-forest">
                  <CheckIcon size={14} /> Repayment on time
                </p>
                <p className="mt-2 text-[11px] text-ink-soft">Projected end balance</p>
                <p className="text-[22px] font-semibold text-ink">{rm(result.onTime.simulated.end_balance)}</p>
                <p className="text-[11px] text-ink-soft">Safe to spend {rm(result.onTime.simulated.safe_to_spend)}</p>
                {result.onTime.simulated.shortfall_date ? (
                  <Pill tone="risk" className="mt-2"><AlertTri size={11} /> Shortfall {fmtDay(result.onTime.simulated.shortfall_date)}</Pill>
                ) : (
                  <Pill tone="sage" className="mt-2"><CheckIcon size={11} /> No shortfall</Pill>
                )}
              </Card>
              <Card className="bg-[#f8e0d8] p-4" delay={60}>
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-risk">
                  <CloseIcon size={14} /> Repayment delayed
                </p>
                <p className="mt-2 text-[11px] text-ink-soft">Projected end balance</p>
                <p className={`text-[22px] font-semibold ${result.delayed.simulated.shortfall_date ? "text-risk" : "text-ink"}`}>
                  {rm(result.delayed.simulated.end_balance)}
                </p>
                <p className="text-[11px] text-ink-soft">Safe to spend {rm(result.delayed.simulated.safe_to_spend)}</p>
                {result.delayed.simulated.shortfall_date ? (
                  <Pill tone="risk" className="mt-2"><AlertTri size={11} /> Shortfall {fmtDay(result.delayed.simulated.shortfall_date)}</Pill>
                ) : (
                  <Pill tone="sage" className="mt-2"><CheckIcon size={11} /> No shortfall</Pill>
                )}
              </Card>
            </div>

            {/* safe-to-spend comparison */}
            <Card className="flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-[12px] text-ink-soft">Safe to spend after purchase</p>
                <p className="mt-0.5 text-[18px] font-semibold text-ink">
                  {rm(baseline.safe_to_spend)} <span className="text-ink-soft">→</span> {rm(result.delayed.simulated.safe_to_spend)}
                </p>
              </div>
              <span className="text-[11.5px] font-medium text-ink-soft">delayed scenario</span>
            </Card>

            {/* chart with legend */}
            <Card className="p-4">
              <div className="flex items-start justify-between">
                <p className="text-[13px] font-semibold text-ink">Projected balance</p>
                <div className="space-y-1 text-right text-[10.5px] text-ink-soft">
                  <p><span className="mr-1 inline-block h-0.5 w-4 rounded bg-ink-soft align-middle" aria-hidden /> Current plan</p>
                  <p><span className="mr-1 inline-block h-0.5 w-4 rounded bg-forest align-middle" aria-hidden /> After purchase</p>
                </div>
              </div>
              <div className="relative mt-2">
                <BalanceAreaChart days={baseline.days} riskDate={baseline.risk_date} shortfallDate={baseline.shortfall_date} className="h-24 w-full opacity-40" />
                <BalanceAreaChart days={result.delayed.simulated.days} riskDate={result.delayed.simulated.risk_date} shortfallDate={result.delayed.simulated.shortfall_date} className="absolute inset-0 h-24 w-full" />
              </div>
              {result.delayed.simulated.shortfall_date && (
                <Pill tone="risk" className="mt-2"><AlertTri size={12} /> Money could run short from {fmtDay(result.delayed.simulated.shortfall_date)}</Pill>
              )}
            </Card>

            <Card className="flex items-start gap-2.5 px-4 py-3.5">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sand/70 text-[11px] font-bold text-warn" aria-hidden>
                i
              </span>
              <p className="text-[12.5px] leading-relaxed text-ink-soft">
                Simulation only. Your actual records will not be changed.
              </p>
            </Card>
          </div>
        )}

        <RewindCard />

        <div className="mt-4">
          <EmptyLeaves className="mx-auto w-36 opacity-80" />
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
