"use client";

import { useCallback, useEffect, useState } from "react";
import { BottomNav, Card, Pill, PreviewBanner, rm, Loading, ErrorNote, Button } from "@/components/ui";
import { BalanceAreaChart, EmptyLeaves } from "@/components/illustrations";
import { AlertIcon, ClockIcon } from "@/components/icons";
import { useApp } from "@/lib/app-shell";
import { fetchWhatIf, supabaseConfigured, type WhatIfResponse } from "@/lib/client";
import { previewWhatIf } from "@/lib/preview";

const fmtDay = (d: string | null) =>
  d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" }) : null;

const QUICK = [50, 100, 150, 200];

export default function WhatIfPage() {
  const { state, previewMode, refresh } = useApp();
  const [amount, setAmount] = useState("100");
  const [onTime, setOnTime] = useState(false);
  const [result, setResult] = useState<WhatIfResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [touched, setTouched] = useState(false);

  const run = useCallback(async () => {
    const n = Number(amount);
    if (isNaN(n) || n < 0) return setError("Enter a valid amount.");
    setBusy(true);
    setError("");
    try {
      const r = previewMode ? previewWhatIf(n, onTime) : await fetchWhatIf(n, onTime);
      setResult(r);
      setTouched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed.");
    } finally {
      setBusy(false);
    }
  }, [amount, onTime, previewMode]);

  useEffect(() => {
    // run one simulation on first load so the page is never empty
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // re-run when the toggle changes after first touch
  useEffect(() => {
    if (touched) void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onTime]);

  if (!state) return <Loading label="Preparing scenarios…" />;

  const baseline = result?.baseline ?? state.lifeline;
  const sim = result?.simulated;
  const drop = sim ? baseline.safe_to_spend - sim.safe_to_spend : 0;

  return (
    <div className="paper-texture min-h-dvh pb-28">
      <div className="mx-auto max-w-md px-5 pt-safe pt-4">
        <div className="mt-2 text-center">
          <h1 className="font-journal text-[22px] font-semibold text-ink">What-if</h1>
          <p className="mt-0.5 text-[12.5px] text-ink-soft">Explore before you spend — nothing here changes your records.</p>
        </div>
        {previewMode && <div className="mt-3"><PreviewBanner /></div>}

        {/* input */}
        <Card className="mt-4 p-4">
          <p className="text-[13px] font-medium text-ink">What if I spend</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[18px] font-semibold text-ink-soft">RM</span>
            <input
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-28 rounded-xl border border-line bg-cream/60 px-3 py-2.5 text-[18px] font-semibold text-ink focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
            />
            <div className="flex gap-1.5">
              {QUICK.map((q) => (
                <button
                  key={q}
                  onClick={() => setAmount(String(q))}
                  className={`rounded-full px-3 py-1.5 text-[12px] font-semibold transition-all ${
                    amount === String(q) ? "bg-forest text-cream" : "bg-sand/70 text-ink-soft hover:text-ink"
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
          <label className="mt-3 flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={onTime}
              onChange={(e) => setOnTime(e.target.checked)}
              className="h-4 w-4 accent-[#5B7A5B]"
            />
            <span className="text-[13px] text-ink-soft">Assume people pay me back on time</span>
          </label>
          {error && <p className="mt-2 text-[12.5px] text-risk">{error}</p>}
          <Button className="mt-3 w-full" onClick={() => void run()} disabled={busy}>
            {busy ? "Simulating…" : "Run simulation"}
          </Button>
        </Card>

        {/* comparison */}
        {sim && (
          <div className="mt-4 space-y-3 animate-fade">
            <div className="grid grid-cols-2 gap-3">
              <Card className="p-4">
                <p className="text-[11.5px] text-ink-soft">Your position now</p>
                <p className="mt-1 text-[20px] font-semibold text-ink">{rm(baseline.safe_to_spend)}</p>
                <p className="mt-0.5 text-[11.5px] text-ink-soft">safe to spend</p>
                <div className="mt-2.5 border-t border-line/70 pt-2.5">
                  <p className="text-[11.5px] text-ink-soft">End balance</p>
                  <p className="text-[14px] font-semibold text-ink">{rm(baseline.end_balance)}</p>
                  {baseline.shortfall_date ? (
                    <Pill tone="risk" className="mt-1.5"><AlertIcon size={11} /> {fmtDay(baseline.shortfall_date)}</Pill>
                  ) : (
                    <Pill tone="sage" className="mt-1.5">No shortfall</Pill>
                  )}
                </div>
              </Card>
              <Card className="p-4" delay={60}>
                <p className="text-[11.5px] text-ink-soft">After the purchase</p>
                <p className={`mt-1 text-[20px] font-semibold ${drop > 0 ? "text-risk" : "text-forest"}`}>{rm(sim.safe_to_spend)}</p>
                <p className="mt-0.5 text-[11.5px] text-ink-soft">
                  {drop > 0 ? `− ${rm(drop)} vs now` : "no change"}
                </p>
                <div className="mt-2.5 border-t border-line/70 pt-2.5">
                  <p className="text-[11.5px] text-ink-soft">End balance</p>
                  <p className="text-[14px] font-semibold text-ink">{rm(sim.end_balance)}</p>
                  {sim.shortfall_date ? (
                    <Pill tone="risk" className="mt-1.5"><AlertIcon size={11} /> {fmtDay(sim.shortfall_date)}</Pill>
                  ) : (
                    <Pill tone="sage" className="mt-1.5">No shortfall</Pill>
                  )}
                </div>
              </Card>
            </div>

            {onTime && (
              <Card className="flex items-center gap-2.5 px-4 py-3">
                <ClockIcon size={16} className="shrink-0 text-forest" />
                <p className="text-[12.5px] leading-relaxed text-ink-soft">
                  This scenario counts expected repayments as if they arrive on schedule. They are still pending money — not cash yet.
                </p>
              </Card>
            )}

            {/* projected balance charts */}
            <Card className="p-4">
              <p className="text-[13px] font-semibold text-ink">Projected balance</p>
              <p className="mt-0.5 text-[11.5px] text-ink-soft">Solid: with purchase · Faded: today&apos;s path</p>
              <div className="relative mt-2">
                <BalanceAreaChart days={baseline.days} riskDate={baseline.risk_date} shortfallDate={baseline.shortfall_date} className="h-24 w-full opacity-40" />
                {sim && (
                  <BalanceAreaChart days={sim.days} riskDate={sim.risk_date} shortfallDate={sim.shortfall_date} className="absolute inset-0 h-24 w-full" />
                )}
              </div>
              {sim?.shortfall_date && (
                <Pill tone="risk" className="mt-2"><AlertIcon size={12} /> Money could run short from {fmtDay(sim.shortfall_date)}</Pill>
              )}
            </Card>
          </div>
        )}

        <div className="mt-4">
          <EmptyLeaves className="mx-auto w-36 opacity-80" />
          <p className="mt-1 text-center text-[11.5px] text-ink-soft/80">
            Simulations are read-only — your real balance is untouched.
          </p>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
