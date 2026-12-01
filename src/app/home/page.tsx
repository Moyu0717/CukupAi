"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppHeader, BottomNav, Card, Pill, PreviewBanner, rm, ErrorNote, Loading, Button } from "@/components/ui";
import { BalanceAreaChart, MountainHeader, SproutLogo } from "@/components/illustrations";
import { CalendarIcon, ScaleIcon, LedgerIcon, MicIcon, AlertIcon, WalletIcon, ClockIcon, ArrowDownIcon, ArrowUpIcon, ChevronRight } from "@/components/icons";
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
  const pendingTotal = receivables.reduce((s, r) => s + (r.amount - r.received), 0);

  return (
    <div className="paper-texture min-h-dvh pb-28">
      {/* header with mountains */}
      <header className="relative">
        <div className="absolute inset-x-0 bottom-0 h-24 overflow-hidden">
          <MountainHeader className="h-full w-full animate-sway origin-bottom opacity-80" />
        </div>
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
        <div className="relative px-5 pb-12 pt-4">
          <p className="text-[14px] text-ink-soft">{greetingWord},</p>
          <h1 className="font-journal mt-0.5 text-[26px] font-semibold text-ink">{name}</h1>
        </div>
      </header>

      <div className="mx-auto max-w-md space-y-5 px-5">
        {previewMode && <PreviewBanner />}

        {/* ── Financial Lifeline — the hero card ── */}
        <section>
          <Card className="overflow-hidden" delay={40}>
            <div className="bg-forest px-5 pb-6 pt-4 text-cream">
              <p className="text-[11.5px] font-medium uppercase tracking-[0.14em] text-cream/80">Financial Lifeline</p>
              <div className="mt-2 flex items-end justify-between">
                <div>
                  <p className="text-[12.5px] text-cream/80">Safe to spend</p>
                  <p className="text-[34px] font-semibold leading-tight tracking-tight">{rm(lifeline.safe_to_spend)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[12px] text-cream/75">Balance</p>
                  <p className="text-[16px] font-semibold">{rm(profile.balance)}</p>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-cream/80">
                <span className="inline-flex items-center gap-1.5">
                  <ClockIcon size={13} />
                  {daysToIncome == null
                    ? `${lifeline.horizon_days}-day estimate`
                    : `${daysToIncome} day${daysToIncome === 1 ? "" : "s"} to next income`}
                </span>
                {lifeline.shortfall_date && (
                  <span className="inline-flex items-center gap-1.5 text-[#f3d9d5]">
                    <AlertIcon size={13} />
                    Runs out {fmtDay(lifeline.shortfall_date)}
                  </span>
                )}
              </div>
            </div>
            <div className="px-4 pb-4 pt-3">
              <BalanceAreaChart days={lifeline.days} riskDate={lifeline.risk_date} shortfallDate={lifeline.shortfall_date} className="h-28 w-full" />
              <div className="mt-1 flex justify-between text-[10.5px] text-ink-soft">
                <span>Today</span>
                <span>{fmtDay(lifeline.days[lifeline.days.length - 1]?.date ?? state.today)}</span>
              </div>
              {(lifeline.risk_date || lifeline.shortfall_date) && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {lifeline.risk_date && (
                    <Pill tone="warn">
                      <AlertIcon size={12} /> Risk day {fmtDay(lifeline.risk_date)}
                    </Pill>
                  )}
                  {lifeline.shortfall_date && (
                    <Pill tone="risk">
                      <AlertIcon size={12} /> Shortfall {fmtDay(lifeline.shortfall_date)}
                    </Pill>
                  )}
                </div>
              )}
            </div>
          </Card>
        </section>

        {/* ── Quick access ── */}
        <section className="grid grid-cols-4 gap-2.5">
          {[
            { href: "/planner", label: "Planner", Icon: CalendarIcon },
            { href: "/records", label: "Records", Icon: LedgerIcon },
            { href: "/what-if", label: "What-if", Icon: ScaleIcon },
            { href: "/milo", label: "Milo", Icon: MicIcon },
          ].map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex flex-col items-center gap-1.5 rounded-[18px] bg-card px-2 py-3.5 shadow-card transition-transform active:scale-[0.97]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sage-soft text-forest">
                <Icon size={19} />
              </span>
              <span className="text-[11.5px] font-semibold text-ink">{label}</span>
            </Link>
          ))}
        </section>

        {/* ── Upcoming events ── */}
        <section>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="font-journal text-[17px] font-semibold text-ink">Upcoming</h2>
            <Link href="/planner" className="flex items-center text-[12.5px] font-medium text-forest">
              Planner <ChevronRight size={13} />
            </Link>
          </div>
          {events.length === 0 ? (
            <Card className="px-4 py-5 text-center text-[13px] text-ink-soft">
              No planned events yet — a quiet week ahead.
            </Card>
          ) : (
            <div className="space-y-2">
              {events.slice(0, 3).map((e, i) => {
                const unpaid = e.budget - e.paid;
                return (
                  <Card key={e.id} className="flex items-center gap-3 px-4 py-3" delay={100 + i * 50}>
                    <div className="flex h-10 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-sage-soft">
                      <span className="text-[10px] font-semibold uppercase leading-none text-forest">
                        {new Date(`${e.date}T00:00:00`).toLocaleDateString("en-MY", { month: "short" })}
                      </span>
                      <span className="text-[13px] font-semibold leading-tight text-ink">
                        {new Date(`${e.date}T00:00:00`).getDate()}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium text-ink">{e.name}</p>
                      <p className="text-[12px] text-ink-soft">
                        {unpaid > 0 ? `${rm(unpaid)} unpaid` : "Fully paid"}
                      </p>
                    </div>
                    <span className="shrink-0 text-[13.5px] font-semibold text-ink">{rm(e.budget)}</span>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* ── Pending money ── */}
        <section>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="font-journal text-[17px] font-semibold text-ink">Pending money</h2>
            <Link href="/records" className="flex items-center text-[12.5px] font-medium text-forest">
              Records <ChevronRight size={13} />
            </Link>
          </div>
          {receivables.length === 0 ? (
            <Card className="px-4 py-5 text-center text-[13px] text-ink-soft">
              Nothing owed to you right now.
            </Card>
          ) : (
            <Card className="divide-y divide-line/70 px-4" delay={140}>
              {receivables.slice(0, 3).map((r) => (
                <div key={r.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-[14px] font-medium text-ink">{r.who}</p>
                    <p className="text-[12px] text-ink-soft">
                      {r.expected_date ? `Expected ${fmtDay(r.expected_date)}` : "No date yet"} · not counted as cash
                    </p>
                  </div>
                  <Pill tone="sand">{rm(r.amount - r.received)}</Pill>
                </div>
              ))}
              <div className="flex items-center justify-between py-3">
                <span className="text-[12.5px] text-ink-soft">Pending total</span>
                <span className="text-[13.5px] font-semibold text-ink">{rm(pendingTotal)}</span>
              </div>
            </Card>
          )}
        </section>

        {/* ── Recent activity ── */}
        <section>
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="font-journal text-[17px] font-semibold text-ink">Recent</h2>
            <Link href="/records" className="flex items-center text-[12.5px] font-medium text-forest">
              All records <ChevronRight size={13} />
            </Link>
          </div>
          <Card className="divide-y divide-line/70 px-4" delay={180}>
            {transactions.slice(0, 4).map((t) => (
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

        <p className="pb-2 pt-1 text-center text-[11px] text-ink-soft/70">
          <WalletIcon size={11} className="mr-1 inline" />
          Safe-to-spend keeps your emergency reserve aside.
        </p>
      </div>
      <BottomNav />
    </div>
  );
}
