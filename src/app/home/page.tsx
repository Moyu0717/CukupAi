"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BottomNav, PreviewBanner, rm, ErrorNote, Loading } from "@/components/ui";
import { LifelineCard } from "@/components/LifelineCard";
import { CalendarIcon, PinIcon, ReceiptIcon, RotateCcwIcon, SettingsIcon } from "@/components/icons";
import { fetchPendingActions } from "@/lib/client";
import { useApp } from "@/lib/app-shell";

function greeting(malay: boolean): string {
  const h = new Date().getHours();
  if (h < 12) return malay ? "Selamat pagi" : "Good morning";
  if (h < 18) return malay ? "Selamat petang" : "Good afternoon";
  return malay ? "Selamat malam" : "Good evening";
}

const STATE_NAMES: Record<string, string> = {
  MLK: "Melaka",
  SGR: "Selangor",
  KUL: "Kuala Lumpur",
  JHR: "Johor",
  PNG: "Penang",
  PRK: "Perak",
  NSN: "N. Sembilan",
  PHG: "Pahang",
  KDH: "Kedah",
  KTN: "Kelantan",
  TRG: "Terengganu",
  PLS: "Perlis",
  SBH: "Sabah",
  SWK: "Sarawak",
  PJY: "Putrajaya",
  LBN: "Labuan",
};

const DAY_TYPES: Record<string, string> = {
  class_weekday: "Class day",
  class_weekend: "Weekend",
  break: "Sem break",
  holiday: "Holiday",
  ramadan: "Ramadan",
};

const fmtDay = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" });

type TodayBudgetStatus = "ok" | "tight" | "over";

const STATUS_PILL: Record<TodayBudgetStatus, { cls: string }> = {
  ok: { cls: "bg-sage-soft text-forest-deep" },
  tight: { cls: "bg-warn-bg text-warn" },
  over: { cls: "bg-risk-bg text-risk" },
};

const STATUS_LABEL: Record<TodayBudgetStatus, { malay: string; english: string }> = {
  ok: { malay: "Dalam landasan", english: "On track" },
  tight: { malay: "Ketat", english: "Tight" },
  over: { malay: "Terlebih hari ini", english: "Over today" },
};

export default function HomePage() {
  const router = useRouter();
  const { state, loading, error, previewMode, refresh, malay } = useApp();
  const [pendingCount, setPendingCount] = useState(0);
  const [greetingWord, setGreetingWord] = useState("");
  useEffect(() => { setGreetingWord(greeting(malay)); }, [malay]);

  const loadPending = () => {
    if (previewMode) {
      setPendingCount(2);
      return;
    }
    fetchPendingActions()
      .then((r) => setPendingCount(r.actions.length))
      .catch(() => {});
  };

  useEffect(() => {
    loadPending();
    // confirming happens on /records — refresh the count when the user comes
    // back to this tab or the window regains focus
    const onVisible = () => {
      if (document.visibilityState === "visible") loadPending();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewMode]);

  if (loading) return <Loading label="Reading your lifeline…" />;
  if (error) return <div className="paper-texture min-h-dvh px-5"><ErrorNote message={error} onRetry={() => void refresh()} /></div>;
  if (!state) {
    // no session — go straight to the welcome/sign-in flow
    router.replace("/welcome");
    return (
      <div className="paper-texture min-h-dvh px-5">
        <Loading label={malay ? "Menuju log masuk…" : "Taking you to sign in…"} />
      </div>
    );
  }

  const { profile, lifeline, events, today_budget: tb, birthdays } = state;
  const name = profile.display_name?.split(" ")[0] ?? null;
  const daysToIncome = profile.next_income_date
    ? Math.max(0, Math.round((new Date(`${profile.next_income_date}T00:00:00`).getTime() - new Date(`${state.today}T00:00:00`).getTime()) / 86400000))
    : null;

  const stateName = profile.state_code ? STATE_NAMES[profile.state_code] ?? "Malaysia" : "Malaysia";
  const dayTypeLabel = tb ? DAY_TYPES[tb.day_type] : undefined;

  const lifelineEvents = [...events.filter((e) => e.status === "planned"), ...(birthdays ?? [])];
  const firstUpcoming = [...lifelineEvents]
    .filter((e) => e.date >= state.today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];

  const barPct = tb ? Math.min(100, Math.max(0, (tb.left / tb.allowance) * 100 || 0)) : 0;
  const over = tb ? Math.max(0, tb.spent - tb.allowance) : 0;

  return (
    <div className="bg-page font-display min-h-dvh pb-28">
      <div className="mx-auto max-w-[430px]">
        {previewMode && (
          <div className="pt-2"><PreviewBanner /></div>
        )}

        {/* ── Top bar ── */}
        <div className="px-5 pt-4 flex justify-between items-center">
          <Link
            href="/settings"
            className="flex h-9 items-center gap-1.5 rounded-full bg-card px-3 text-[12px] font-semibold text-ink shadow-card"
          >
            <PinIcon size={14} className="text-forest-deep" />
            {stateName}
            {dayTypeLabel ? ` · ${dayTypeLabel}` : ""}
          </Link>
          <Link
            href="/settings"
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink"
            aria-label="Settings"
          >
            <SettingsIcon size={22} />
          </Link>
        </div>

        {/* ── Greeting ── */}
        <div className="px-5 mt-5">
          <h1 className="font-sans text-[32px] leading-[37px] font-extrabold tracking-tight text-ink">
            {greetingWord}
            {name && (
              <>
                ,<br />
                {name}
              </>
            )}
          </h1>
          {daysToIncome != null && (
            <p className="mt-1.5 text-[13px] text-ink-soft">
              {daysToIncome}{" "}
            {malay
              ? `${daysToIncome === 1 ? "hari" : "hari"} lagi sebelum elaun seterusnya`
              : daysToIncome === 1
                ? "day to your next allowance"
                : "days to your next allowance"}
            </p>
          )}
        </div>

        {/* ── Illustration, faded into the page colour like the mobile app ── */}
        <div className="relative mx-auto mt-2 w-[94%] max-w-[380px]" style={{ aspectRatio: "4 / 3" }}>
          <img
            src="/assets/cukup/home-balcony.webp"
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 50% 50% at 50% 50%, transparent 0%, transparent 50%, rgba(248,241,229,0.75) 82%, #F8F1E5 100%)",
            }}
          />
        </div>

        {/* ── Glass budget bar, overlapping the illustration ── */}
        {tb && (
          <div className="glass relative -mt-[86px] mx-4 rounded-3xl px-[18px] pt-3.5 pb-4">
            <div className="flex items-center justify-between">
              <p className="text-[10.5px] font-bold tracking-[.08em] text-ink-soft">{malay ? "BAJET HARI INI" : "TODAY'S BUDGET"}</p>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUS_PILL[tb.status].cls}`}>
                {malay ? STATUS_LABEL[tb.status].malay : STATUS_LABEL[tb.status].english}
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <p className={`text-[30px] font-extrabold leading-tight ${over > 0 ? "text-risk" : "text-ink"}`}>
                {over > 0 ? (malay ? `Lebih ${rm(over)}` : `Over by ${rm(over)}`) : rm(tb.left)}
              </p>
              <p className="text-[12.5px] text-ink-soft">{malay ? `baki daripada ${rm(tb.allowance)}` : `left of ${rm(tb.allowance)}`}</p>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-ink/10">
              <div className={`h-full rounded-full ${over > 0 ? "bg-risk" : "bg-forest"}`} style={{ width: `${over > 0 ? 100 : barPct}%` }} />
            </div>
            <p className="mt-1.5 text-[11px] text-ink-soft">
              {malay ? `Belanja ${rm(tb.spent)} daripada ${rm(tb.allowance)}` : `Spent ${rm(tb.spent)} of ${rm(tb.allowance)}`}
            </p>
            {over > 0 && (
              <p className="mt-1 text-[11px] text-ink-soft">
                {malay ? "Bajet hari ini sudah habis. Esok bermula semula." : "Today's budget is used up. Tomorrow starts fresh."}
              </p>
            )}
          </div>
        )}

        {/* ── Lifeline ── */}
        <Link href="/what-if" className="mx-4 mt-4 block">
          <LifelineCard
            days={lifeline.days}
            events={lifelineEvents}
            incomeDate={profile.next_income_date}
            incomeAmount={profile.next_income}
          />
        </Link>

        {/* ── Chips ── */}
        <div className="mx-4 mt-3 grid grid-cols-3 gap-2">
          <Link
            href="/what-if?tab=past"
            className="flex h-[52px] items-center gap-2 rounded-2xl bg-butter px-2.5 text-[12.5px] font-bold text-ink"
          >
            <RotateCcwIcon size={16} className="shrink-0" aria-hidden />
            <span className="truncate">{malay ? "Undur" : "Rewind"}</span>
          </Link>
          <Link
            href="/records?tab=confirm"
            className="flex h-[52px] items-center gap-2 rounded-2xl bg-peach px-2.5 text-[12.5px] font-bold text-ink"
          >
            <span className="relative shrink-0">
              <ReceiptIcon size={16} />
              {pendingCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber px-1 text-[10px] font-bold text-white">
                  {pendingCount}
                </span>
              )}
            </span>
            <span className="truncate">{malay ? "Perlu sahkan" : "To confirm"}</span>
          </Link>
          <Link
            href="/planner"
            className="flex h-[52px] items-center gap-2 rounded-2xl bg-leaf px-2.5 text-[12.5px] font-bold text-ink"
          >
            <CalendarIcon size={16} className="shrink-0" />
            <span className="truncate">
              {firstUpcoming
                ? `${firstUpcoming.name.split(" ")[0]} · ${fmtDay(firstUpcoming.date)}`
                : malay
                  ? "Perancang"
                  : "Planner"}
            </span>
          </Link>
        </div>

        {(state.receivables?.length ?? 0) > 0 && (
          <div className="mx-4 mt-3 rounded-2xl bg-leaf px-4 py-3.5">
            <p className="mb-1 text-[12.5px] font-bold text-ink">{malay ? "Hutang kepada anda" : "Owed to you"}</p>
            {state.receivables.map((r) => (
              <p key={r.id} className="text-[12.5px] text-ink">
                {r.who} · {rm(r.amount - r.received)}
                {r.expected_date ? ` · ${fmtDay(r.expected_date)}` : ""}
              </p>
            ))}
          </div>
        )}
      </div>
      <BottomNav />
    </div>
  );
}
