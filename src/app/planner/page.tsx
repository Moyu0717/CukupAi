"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BottomNav, Card, Pill, PreviewBanner, rm, Loading, ErrorNote, Button, Hero } from "@/components/ui";
import { EmptyLeaves } from "@/components/illustrations";
import { PlusIcon, AlertIcon, EditIcon, CalendarIcon } from "@/components/icons";
import { useApp } from "@/lib/app-shell";
import {
  fetchEvents,
  createEvent,
  patchEvent,
  type EventItem,
  type BirthdayItem,
  type Holiday,
} from "@/lib/client";
import { previewState } from "@/lib/preview";
import { todayMY } from "@/lib/time";
import SemesterCard from "@/components/SemesterCard";

const fmtDay = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { weekday: "short", day: "numeric", month: "short" });

type UpcomingRow =
  | { kind: "plan"; id: string; name: string; date: string; budget: number; paid: number; event: EventItem }
  | { kind: "birthday"; id: string; name: string; date: string; budget: number; event: BirthdayItem }
  | { kind: "holiday"; id: string; name: string; date: string; event: Holiday };

export default function PlannerPage() {
  const { state, previewMode, refresh, loading: appLoading, malay } = useApp();
  const router = useRouter();
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [rescheduling, setRescheduling] = useState<EventItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState<EventItem | null>(null);

  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [budget, setBudget] = useState("");
  const [paid, setPaid] = useState("0");

  const load = async () => {
    try {
      setError("");
      if (previewMode) {
        setEvents(previewState().events);
        return;
      }
      const r = await fetchEvents();
      setEvents(r.events);
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        // no session — send the visitor to the sign-in flow
        router.replace("/welcome");
        return;
      }
      setError(e.message || "Could not load events.");
    }
  };

  // load after mount — calling setState during render throws (React rules)
  useEffect(() => {
    if (previewMode || !appLoading) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appLoading, previewMode]);

  if (events === null)
    return error ? (
      <div className="paper-texture min-h-dvh px-5"><ErrorNote message={error} onRetry={() => void load()} /></div>
    ) : (
      <Loading />
    );

  // the backend's "today" is the Malaysian calendar date, not the server's UTC date
  const today = state?.today ?? todayMY();
  const upcomingRows: UpcomingRow[] = [
    ...events
      .filter((e) => e.status === "planned")
      .map((e): UpcomingRow => ({ kind: "plan", id: e.id, name: e.name, date: e.date, budget: e.budget, paid: e.paid, event: e })),
    ...(state?.birthdays ?? [])
      .map((b): UpcomingRow => ({ kind: "birthday", id: b.id, name: b.name, date: b.date, budget: b.budget, event: b })),
    ...(state?.holidays ?? [])
      .map((h): UpcomingRow => ({ kind: "holiday", id: `holiday-${h.date}-${h.name}`, name: h.name, date: h.date, event: h })),
  ]
    .filter((r) => r.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = upcomingRows.filter((r): r is Extract<UpcomingRow, { kind: "plan" }> => r.kind === "plan");
  const past = events
    .filter((e) => e.status !== "planned" || e.date < today)
    .sort((a, b) => b.date.localeCompare(a.date));
  const unpaidReserved = upcoming.reduce((s, e) => s + Math.max(e.budget - e.paid, 0), 0);

  const openAdd = () => {
    setName(""); setDate(""); setBudget(""); setPaid("0");
    setAdding(true);
  };

  const openEdit = (e: EventItem) => {
    setEditing(e); setRescheduling(null);
    setName(e.name); setDate(e.date); setBudget(String(e.budget)); setPaid(String(e.paid));
  };

  const openReschedule = (e: EventItem) => {
    setRescheduling(e); setEditing(null);
    setDate(e.date);
  };

  const closeForm = () => { setAdding(false); setEditing(null); setRescheduling(null); setError(""); };

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const n = Number(budget);
    if ((adding || editing) && !name.trim()) return setError("Please give the event a name.");
    if (!date) return setError("Please pick a date.");
    if ((adding || editing) && (isNaN(n) || n < 0)) return setError("Please enter a valid budget.");
    setBusy(true);
    setError("");
    try {
      if (rescheduling) {
        await patchEvent(rescheduling.id, { date });
      } else if (editing) {
        await patchEvent(editing.id, { name: name.trim(), date, budget: n });
      } else {
        await createEvent({ name: name.trim(), date, budget: n, paid: Number(paid) || 0 });
      }
      closeForm();
      await load();
      if (!previewMode) void refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the event.");
    } finally {
      setBusy(false);
    }
  };

  const cancelEvent = async (ev: EventItem) => {
    setBusy(true);
    try {
      await patchEvent(ev.id, { status: "cancelled" });
      await load();
      setCancelling(null);
      closeForm();
      if (!previewMode) void refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel the event.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="paper-texture min-h-dvh pb-28">
      <div className="mx-auto max-w-md px-5 pt-safe pt-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-[26px] font-semibold text-ink">{malay ? "Perancang" : "Planner"}</h1>
            <p className="mt-0.5 text-[13px] text-ink-soft">Plan your upcoming expenses.</p>
          </div>
        </div>

        <Hero
          src="/assets/cukup/planner-calendar.webp"
          alt="Miniature calendar, sage backpack and desk plants"
          height={195}
          tint="#E4D0B0"
          position="center 62%"
          priority
        />
        {previewMode && <div className="-mt-4 relative z-10"><PreviewBanner /></div>}

        {/* Upcoming / Past toggle */}
        <div className="relative z-10 -mt-5 flex rounded-full bg-card p-1 shadow-lift">
          {(["upcoming", "past"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 rounded-full py-2.5 text-[13.5px] font-semibold capitalize transition-all duration-200 ${
                tab === t ? "bg-forest text-cream" : "text-ink-soft hover:text-ink"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Semester card */}
        <div className="relative z-10 mt-4">
          <SemesterCard previewMode={previewMode} today={today} />
        </div>

        {error && !adding && !editing && !rescheduling && <p className="mt-2 text-[12.5px] text-risk">{error}</p>}

        <div className="mt-4 space-y-3">
          {tab === "upcoming" && upcoming.length === 0 && (
            <Card className="px-4 py-8 text-center">
              <EmptyLeaves className="mx-auto w-36" />
              <p className="mt-1 text-[13px] text-ink-soft">Nothing planned yet. Add one with the + button.</p>
            </Card>
          )}
          {tab === "upcoming" && upcomingRows.map((r, i) => {
            const d = new Date(`${r.date}T00:00:00`);
            const weekday = d.toLocaleDateString("en-MY", { weekday: "short" }).toUpperCase();
            const tileBg = r.kind === "plan" ? "bg-butter" : r.kind === "birthday" ? "bg-peach" : "bg-leaf";
            const sub =
              r.kind === "plan"
                ? `Budget ${rm(r.budget)} · paid ${rm(r.paid)}`
                : r.kind === "birthday"
                  ? `${rm(r.budget)} set aside`
                  : "Public holiday";
            const unpaid = r.kind === "plan" ? Math.max(r.budget - r.paid, 0) : 0;
            const pill =
              r.kind === "plan" && unpaid > 0 ? (
                <span className="rounded-full bg-risk-bg px-2.5 py-1 text-[10.5px] font-semibold text-risk">Unpaid</span>
              ) : r.kind === "birthday" ? (
                <span className="rounded-full bg-peach/60 px-2.5 py-1 text-[10.5px] font-semibold text-ink">Birthday</span>
              ) : r.kind === "holiday" ? (
                <span className="rounded-full bg-leaf/50 px-2.5 py-1 text-[10.5px] font-semibold text-ink">Holiday</span>
              ) : null;
            const body = (
              <>
                <div className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl ${tileBg}`}>
                  <span className="text-[9px] font-bold uppercase leading-none text-ink-soft">{weekday}</span>
                  <span className="text-[16px] font-extrabold leading-tight text-ink">{d.getDate()}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-bold text-ink">{r.name}</p>
                  <p className="mt-0.5 text-[12px] text-ink-soft">{sub}</p>
                </div>
                {pill}
              </>
            );
            return r.kind === "plan" ? (
              <div
                key={r.id}
                role="button"
                tabIndex={0}
                onClick={() => openEdit(r.event)}
                onKeyDown={(ev) => ev.key === "Enter" && openEdit(r.event)}
                className="h-[62px] rounded-2xl bg-card px-3 shadow-card flex items-center gap-3 cursor-pointer transition-opacity hover:opacity-90"
              >
                {body}
              </div>
            ) : (
              <div key={r.id} className="h-[62px] rounded-2xl bg-card px-3 shadow-card flex items-center gap-3">
                {body}
              </div>
            );
          })}

          {tab === "upcoming" && upcoming.length > 0 && (
            <Button className="w-full" onClick={openAdd}>
              <PlusIcon size={16} /> Add Event
            </Button>
          )}

          {tab === "past" && past.length === 0 && (
            <Card className="px-4 py-8 text-center text-[13px] text-ink-soft">No past events.</Card>
          )}
          {tab === "past" && past.map((e, i) => (
            <Card key={e.id} className="flex items-center justify-between px-4 py-3.5 opacity-75" delay={i * 40}>
              <div>
                <p className="text-[14px] font-medium text-ink-soft">{e.name}</p>
                <p className="text-[11.5px] text-ink-soft/80">{fmtDay(e.date)} · {rm(e.budget)}</p>
              </div>
              <Pill tone="muted">{e.status}</Pill>
            </Card>
          ))}
        </div>
      </div>

      {/* floating add */}
      <button
        onClick={openAdd}
        aria-label="Add event"
        className="fixed bottom-24 z-30 flex items-center justify-center rounded-full bg-forest text-cream shadow-lift transition-transform active:scale-95"
        style={{ width: 52, height: 52, left: "calc(50% + 140px)" }}
      >
        <PlusIcon size={22} />
      </button>

      {/* sheets */}
      {(adding || editing || rescheduling) && (
        <div className="fixed inset-0 z-50 flex items-end bg-ink/30 backdrop-blur-[2px]" onClick={closeForm}>
          <div
            className="mx-auto w-full max-w-md rounded-t-3xl bg-card p-5 pb-28 animate-rise"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
            <h2 className="font-journal text-[18px] font-semibold text-ink">
              {adding ? "New Event" : rescheduling ? "Reschedule" : "Edit Budget"}
            </h2>
            {editing && (
              <p className="mt-1 flex items-center gap-1 text-[11.5px] text-warn">
                <AlertIcon size={12} /> Cancelling releases only the unpaid part of the budget.
              </p>
            )}
            <form onSubmit={submit} className="mt-4 space-y-3.5">
              {(adding || editing) && (
                <>
                  <input
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Event name, e.g. KL Competition"
                    className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                  />
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <label className="mb-1 block text-[12px] text-ink-soft">Budget (RM)</label>
                      <input
                        inputMode="decimal"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        placeholder="150"
                        className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] font-semibold focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                      />
                    </div>
                    {adding && (
                      <div className="flex-1">
                        <label className="mb-1 block text-[12px] text-ink-soft">Already paid (RM)</label>
                        <input
                          inputMode="decimal"
                          value={paid}
                          onChange={(e) => setPaid(e.target.value)}
                          className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] font-semibold focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                        />
                      </div>
                    )}
                  </div>
                </>
              )}
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] text-ink focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
              />
              {error && <p className="text-[12.5px] text-risk">{error}</p>}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Saving…" : adding ? "Add Event" : rescheduling ? "Save new date" : "Save changes"}
              </Button>
              {editing && (
                <button
                  type="button"
                  onClick={() => editing && setCancelling(editing)}
                  disabled={busy}
                  className="w-full rounded-xl py-2.5 text-[13.5px] font-medium text-risk transition-opacity hover:opacity-75 disabled:opacity-50"
                >
                  Cancel Event
                </button>
              )}
            </form>
          </div>
        </div>
      )}
      {cancelling && (
        <div className="fixed inset-0 z-50 flex items-end bg-ink/30 backdrop-blur-[2px]" onClick={() => setCancelling(null)}>
          <div
            className="mx-auto w-full max-w-md rounded-t-3xl bg-card p-5 pb-10 animate-rise"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
            <h2 className="font-journal text-[18px] font-semibold text-ink">Cancel this event?</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
              {cancelling.name} on {fmtDay(cancelling.date)}. The unpaid part of the budget (
              {rm(Math.max(cancelling.budget - cancelling.paid, 0))}) goes back into your safe-to-spend. Events cannot be
              restored after cancelling.
            </p>
            <Button variant="danger" className="mt-4 w-full" disabled={busy} onClick={() => void cancelEvent(cancelling)}>
              {busy ? "Cancelling…" : "Cancel Event"}
            </Button>
          </div>
        </div>
      )}
      <BottomNav />
    </div>
  );
}
