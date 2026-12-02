"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppHeader, BottomNav, Card, Hero, Pill, PreviewBanner, rm, ErrorNote, Loading } from "@/components/ui";
import { BalanceAreaChart } from "@/components/illustrations";
import { CalendarIcon, AlertIcon, ClockIcon, ArrowDownIcon, ArrowUpIcon, ChevronRight, WalletIcon, SproutIcon } from "@/components/icons";
import { useApp } from "@/lib/app-shell";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning";
  if (h < 18) return "Good Afternoon";
  return "Good Evening";
}

const fmtDay = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" });

export default function HomePage() {
  const router = useRouter();
  const { state, loading, error, previewMode, refresh, signOut } = useApp();
  // greeting depends on the visitor's local hour: computed after mount so the
  // server render (UTC) and the client can't disagree during hydration
  const [greetingWord, setGreetingWord] = useState("");
  useEffect(() => {
    setGreetingWord(greeting());
  }, []);

  if (loading) return <Loading label="Reading your lifeline…" />;
  if (error) return <div className="paper-texture min-h-dvh px-5"><ErrorNote message={error} onRetry={() => void refresh()} /></div>;
  if (!state) {
    return (
      <div className="paper-texture min-h-dvh px-5">
        <ErrorNote message="Not signed in." onRetry={() => { signOut(); router.replace("/welcome"); }} />
      </div>
    );
  }

  const { profile, lifeline, events, receivables, transactions } = state;
  const name = profile.display_name?.split(" ")[0] ?? "there";
  const daysToIncome = profile.next_income_date
    ? Math.max(0, Math.round((new Date(`${profile.next_income_date}T00:00:00`).getTime() - new Date(`${state.today}T00:00:00`).getTime()) / 86400000))
    : null;
  const nextEvent = events[0];
  const nextRecv = receivables[0];

  return (
    <div className="paper-texture min-h-dvh pb-28">
      {/* ── Integrated hero: greeting + balcony illustration as one composition ── */}
      <header className="relative">
        <div className="absolute inset-x-0 top-0 z-20">
          <AppHeader
            right={
              <button
                onClick={() => { signOut(); router.replace("/welcome"); }}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-card/90 text-ink-soft shadow-card transition-transform active:scale-95"
                aria-label="Sign out"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 5h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4M6 12h9" />
                </svg>
              </button>
            }
          />
        </div>
        <Hero
          src="/assets/cukup/home-balcony.webp"
          alt="Student reading on a cozy balcony with plants"
          height={282}
          tint="#FAF2E7"
          position="72% 78%"
          priority
        >
          {/* localised cream gradient behind the greeting text */}
          <div className="hero-scrim absolute inset-0" />
          <div className="absolute left-5 top-16 z-10 max-w-[62%]">
            <h1 className="text-[26px] font-bold leading-[1.15] text-ink">
              {greetingWord},
              <br />
              {name} <span aria-hidden className="text-[20px]">👋</span>
            </h1>
            <p className="mt-1.5 text-[13px] leading-snug text-ink-soft">
              Let&apos;s check your financial
              <br />
              lifeline today.
            </p>
          </div>
        </Hero>
      </header>

      <div className="mx-auto max-w-[430px] space-y-3.5 px-4">
        {previewMode && <div className="relative z-20 -mt-3"><PreviewBanner /></div>}

        {/* ── Financial Lifeline card, floating over the hero's lower edge ── */}
        <Card className="relative z-10 -mt-2 overflow-hidden" delay={40}>
          <div className="flex items-center justify-between px-4 pt-3.5">
            <p className="flex items-center gap-2 text-[14.5px] font-semibold text-ink">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sage-soft text-forest">
                <SproutIcon size={15} />
              </span>
              Financial Lifeline
            </p>
            <div className="text-right text-[11px]">
              <p className="flex items-center justify-end gap-1 text-ink-soft">
                <WalletIcon size={11} /> Current Balance
              </p>
              <p className="text-[13.5px] font-semibold text-ink">{rm(profile.balance)}</p>
            </div>
          </div>
          <div className="px-4 pt-1">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[12.5px] text-ink-soft">Safe to spend today</p>
                <p className="mt-0.5 text-[36px] font-bold leading-tight tracking-tight text-ink">{rm(lifeline.safe_to_spend)}</p>
              </div>
              <div className="text-right text-[11px]">
                <p className="flex items-center justify-end gap-1 text-ink-soft">
                  <CalendarIcon size={11} /> Next Income
                </p>
                <p className="text-[13.5px] font-semibold text-ink">
                  {daysToIncome == null ? `${lifeline.horizon_days}-day est.` : `${daysToIncome} day${daysToIncome === 1 ? "" : "s"}`}
                </p>
              </div>
            </div>
            {(lifeline.risk_date || lifeline.shortfall_date) && (
              <div className="mt-1.5 flex flex-wrap gap-2">
                {lifeline.risk_date && (
                  <Pill tone="warn"><AlertIcon size={12} /> Risk day {fmtDay(lifeline.risk_date)}</Pill>
                )}
                {lifeline.shortfall_date && (
                  <Pill tone="risk"><AlertIcon size={12} /> Runs out {fmtDay(lifeline.shortfall_date)}</Pill>
                )}
              </div>
            )}
          </div>
          <div className="px-4 pb-3.5 pt-1.5">
            <BalanceAreaChart days={lifeline.days} riskDate={lifeline.risk_date} shortfallDate={lifeline.shortfall_date} className="h-20 w-full" />
            <div className="mt-0.5 flex justify-between text-[10px] text-ink-soft">
              <span>Today</span>
              <span>{fmtDay(lifeline.days[lifeline.days.length - 1]?.date ?? state.today)}</span>
            </div>
          </div>
        </Card>

        {/* ── Quick summary cards ── */}
        <section className="grid grid-cols-2 gap-3">
          <Card className="p-3" delay={90}>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-soft">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sand text-forest" aria-hidden>
                <CalendarIcon size={12} />
              </span>
              Upcoming Event
            </p>
            {nextEvent ? (
              <Link href="/planner" className="mt-1 block">
                <p className="truncate text-[13px] font-semibold text-ink">{nextEvent.name}</p>
                <p className="text-[11px] text-ink-soft">
                  RM {(nextEvent.budget - nextEvent.paid).toFixed(2)} unpaid · {fmtDay(nextEvent.date)}
                </p>
              </Link>
            ) : (
              <p className="mt-1 text-[12px] text-ink-soft">Nothing planned</p>
            )}
          </Card>
          <Card className="p-3" delay={120}>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-soft">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sand text-forest" aria-hidden>
                <WalletIcon size={12} />
              </span>
              Pending Money
            </p>
            {nextRecv ? (
              <Link href="/records" className="mt-1 block">
                <p className="truncate text-[13px] font-semibold text-ink">{nextRecv.who} owes</p>
                <p className="text-[11px] text-ink-soft">
                  RM {(nextRecv.amount - nextRecv.received).toFixed(2)}
                  {nextRecv.expected_date ? ` · ${fmtDay(nextRecv.expected_date)}` : ""}
                </p>
              </Link>
            ) : (
              <p className="mt-1 text-[12px] text-ink-soft">Nothing pending</p>
            )}
          </Card>
        </section>

        {/* ── Recent activity ── */}
        <section>
          <div className="mb-1.5 flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold text-ink">Recent</h2>
            <Link href="/records" className="flex items-center text-[12px] font-medium text-forest">
              All records <ChevronRight size={12} />
            </Link>
          </div>
          <Card className="divide-y divide-line/70 px-3.5" delay={160}>
            {transactions.slice(0, 3).map((t) => (
              <div key={t.id} className="flex items-center gap-2.5 py-2">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                    t.type === "income" ? "bg-sage-soft text-forest" : "bg-risk-bg text-risk"
                  }`}
                >
                  {t.type === "income" ? <ArrowUpIcon size={13} /> : <ArrowDownIcon size={13} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] text-ink">{t.note || t.category}</p>
                  <p className="text-[10.5px] text-ink-soft">{fmtDay(t.occurred_on)} · {t.category}</p>
                </div>
                <span className={`shrink-0 text-[13px] font-semibold ${t.type === "income" ? "text-forest" : "text-risk"}`}>
                  {t.type === "income" ? "+" : "−"}
                  {rm(t.amount)}
                </span>
              </div>
            ))}
          </Card>
        </section>

        <p className="flex items-center justify-center gap-1.5 pb-1 text-center text-[10.5px] text-ink-soft/70">
          <ClockIcon size={11} /> Safe-to-spend keeps your emergency reserve aside.
        </p>
      </div>
      <BottomNav />
    </div>
  );
}
