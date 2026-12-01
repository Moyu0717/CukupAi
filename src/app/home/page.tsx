"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppHeader, BottomNav, Card, Pill, PreviewBanner, rm, ErrorNote, Loading } from "@/components/ui";
import { BalanceAreaChart } from "@/components/illustrations";
import { HomeScene } from "@/components/scenes";
import { CalendarIcon, ScaleIcon, LedgerIcon, MicIcon, AlertIcon, ClockIcon, ArrowDownIcon, ArrowUpIcon, ChevronRight, WalletIcon } from "@/components/icons";
import { useApp } from "@/lib/app-shell";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning";
  if (h < 18) return "Good Afternoon";
  return "Good Evening";
}

const greetingWord = greeting();

const fmtDay = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" });

export default function HomePage() {
  const router = useRouter();
  const { state, loading, error, previewMode, refresh, signOut } = useApp();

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
      {/* ── Greeting + scene header ── */}
      <header className="px-5 pt-safe pt-4">
        <AppHeader
          right={
            <button
              onClick={() => { signOut(); router.replace("/welcome"); }}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-card text-ink-soft shadow-card transition-transform active:scale-95"
              aria-label="Sign out"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 5h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4M6 12h9" />
              </svg>
            </button>
          }
        />
        <div className="mt-3">
          <h1 className="text-[24px] font-semibold leading-tight text-ink">
            {greetingWord},
            <br />
            {name} <span aria-hidden className="text-[20px]">👋</span>
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
            Let&apos;s check your
            <br />
            financial lifeline today.
          </p>
        </div>
        <div className="mt-3 overflow-hidden rounded-2xl shadow-card">
          <HomeScene className="h-36 w-full" />
        </div>
      </header>

      <div className="mx-auto max-w-md space-y-4 px-5 pt-4">
        {previewMode && <PreviewBanner />}

        {/* ── Financial Lifeline hero ── */}
        <Card className="overflow-hidden" delay={40}>
          <div className="flex items-center justify-between px-4 pt-4">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sage-soft text-forest">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <path d="M12 20v-7M12 13c-1-4-4-6-8-6 1 4 4 6 8 6ZM12 13c1-4 4-6 8-6-1 4-4 6-8 6Z" />
                </svg>
              </span>
              Financial Lifeline
            </p>
            <div className="text-right text-[11.5px]">
              <p className="text-ink-soft">Current Balance</p>
              <p className="text-[14px] font-semibold text-ink">{rm(profile.balance)}</p>
            </div>
          </div>
          <div className="px-4 pt-2">
            <p className="text-[13px] text-ink-soft">Safe to spend today</p>
            <p className="mt-0.5 text-[36px] font-semibold tracking-tight text-ink">{rm(lifeline.safe_to_spend)}</p>
            <div className="mt-1 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sand/70 px-2.5 py-1 text-[11.5px] font-medium text-ink-soft">
                <WalletIcon size={12} /> Next Income {daysToIncome == null ? "—" : `${daysToIncome} days`}
              </span>
              {lifeline.shortfall_date && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3e0dd] px-2.5 py-1 text-[11.5px] font-medium text-risk">
                  <AlertIcon size={12} /> Runs out {fmtDay(lifeline.shortfall_date)}
                </span>
              )}
            </div>
          </div>
          <div className="px-4 pb-4 pt-2">
            <BalanceAreaChart days={lifeline.days} riskDate={lifeline.risk_date} shortfallDate={lifeline.shortfall_date} className="h-24 w-full" />
          </div>
        </Card>

        {/* ── Mini cards row ── */}
        <section className="grid grid-cols-2 gap-3">
          <Card className="p-3.5" delay={90}>
            <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-soft">
              <CalendarIcon size={13} /> Upcoming Event
            </p>
            {nextEvent ? (
              <Link href="/planner" className="mt-1.5 block">
                <p className="truncate text-[13.5px] font-semibold text-ink">{nextEvent.name}</p>
                <p className="text-[11.5px] text-ink-soft">
                  {rm(nextEvent.budget)} · {fmtDay(nextEvent.date)}
                </p>
              </Link>
            ) : (
              <p className="mt-1.5 text-[12px] text-ink-soft">Nothing planned</p>
            )}
          </Card>
          <Card className="p-3.5" delay={120}>
            <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-soft">
              <span className="inline-block h-3 w-3 rounded-full bg-sage" aria-hidden /> Pending Money
            </p>
            {nextRecv ? (
              <Link href="/records" className="mt-1.5 block">
                <p className="text-[13.5px] font-semibold text-ink">{nextRecv.who} owes</p>
                <p className="text-[11.5px] text-ink-soft">
                  RM {(nextRecv.amount - nextRecv.received).toFixed(2)}
                  {nextRecv.expected_date ? ` · ${fmtDay(nextRecv.expected_date)}` : ""}
                </p>
              </Link>
            ) : (
              <p className="mt-1.5 text-[12px] text-ink-soft">Nothing pending</p>
            )}
          </Card>
        </section>

        {/* ── Recent activity ── */}
        <section>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="font-journal text-[17px] font-semibold text-ink">Recent</h2>
            <Link href="/records" className="flex items-center text-[12.5px] font-medium text-forest">
              All records <ChevronRight size={13} />
            </Link>
          </div>
          <Card className="divide-y divide-line/70 px-4" delay={160}>
            {transactions.slice(0, 3).map((t) => (
              <div key={t.id} className="flex items-center gap-3 py-2.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                    t.type === "income" ? "bg-sage-soft text-forest" : "bg-[#f2ecdd] text-warn"
                  }`}
                >
                  {t.type === "income" ? <ArrowUpIcon size={14} /> : <ArrowDownIcon size={14} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] text-ink">{t.note || t.category}</p>
                  <p className="text-[11px] text-ink-soft">{fmtDay(t.occurred_on)} · {t.category}</p>
                </div>
                <span className={`shrink-0 text-[13.5px] font-semibold ${t.type === "income" ? "text-forest" : "text-ink"}`}>
                  {t.type === "income" ? "+" : "−"}
                  {rm(t.amount)}
                </span>
              </div>
            ))}
          </Card>
        </section>

        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <Link href="/what-if" className="flex items-center justify-center gap-1.5 rounded-full bg-card py-2.5 text-[12.5px] font-semibold text-forest shadow-card transition-transform active:scale-[0.97]">
            <ScaleIcon size={15} /> What-if
          </Link>
          <Link href="/milo" className="flex items-center justify-center gap-1.5 rounded-full bg-forest py-2.5 text-[12.5px] font-semibold text-cream shadow-card transition-transform active:scale-[0.97]">
            <MicIcon size={15} /> Milo
          </Link>
          <Link href="/records" className="flex items-center justify-center gap-1.5 rounded-full bg-card py-2.5 text-[12.5px] font-semibold text-forest shadow-card transition-transform active:scale-[0.97]">
            <LedgerIcon size={15} /> Records
          </Link>
        </div>
        <p className="flex items-center justify-center gap-1.5 pb-1 text-center text-[11px] text-ink-soft/70">
          <ClockIcon size={11} /> Safe-to-spend keeps your emergency reserve aside.
        </p>
      </div>
      <BottomNav />
    </div>
  );
}
