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
} from "@/lib/client";
import { previewState } from "@/lib/preview";
import { todayMY } from "@/lib/time";

const fmtDay = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { weekday: "short", day: "numeric", month: "short" });

export default function PlannerPage() {
  const { state, previewMode, refresh, loading: appLoading, malay } = useApp();
  const router = useRouter();
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [rescheduling, setRescheduling] = useState<EventItem | null>(null);
  const [cancelling, setCancelling] = useState<EventItem | null>(null);
  const [busy, setBusy] = useState(false);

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

  // load after mount — but only once the app shell has restored the session,
  // otherwise the first fetch goes out without the token and bounces to /welcome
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
  const upcoming = events
    .filter((e) => e.status === "planned" && e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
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
      setCancelling(null);
      await load();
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

        {error && !adding && !editing && !rescheduling && <p className="mt-2 text-[12.5px] text-risk">{error}</p>}

        <div className="mt-4 space-y-3">
          {tab === "upcoming" && upcoming.length === 0 && (
            <Card className="px-4 py-8 text-center">
              <EmptyLeaves className="mx-auto w-36" />
              <p className="mt-1 text-[13px] text-ink-soft">Nothing planned yet. Add one with the + button.</p>
            </Card>
          )}
          {tab === "upcoming" && upcoming.map((e, i) => {
            const unpaid = Math.max(e.budget - e.paid, 0);
            const d = new Date(`${e.date}T00:00:00`);
            return (
              <Card key={e.id} className="p-4" delay={i * 40}>
                <div className="flex items-center gap-3.5">
                  <div className="flex w-12 shrink-0 flex-col items-center rounded-xl bg-sand/70 py-2">
                    <span className="text-[10.5px] font-semibold uppercase text-ink-soft">
                      {d.toLocaleDateString("en-MY", { month: "short" })}
                    </span>
                    <span className="text-[19px] font-semibold leading-tight text-ink">{d.getDate()}</span>
                    <span className="text-[10.5px] text-ink-soft">{d.toLocaleDateString("en-MY", { weekday: "short" })}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-ink">{e.name}</p>
                    <p className="mt-0.5 text-[12.5px] text-ink-soft">Budget: <span className="font-medium text-ink">{rm(e.budget)}</span></p>
                    <p className="text-[12.5px] text-ink-soft">Paid: <span className="font-medium text-ink">{rm(e.paid)}</span></p>
                    {unpaid > 0 && <Pill tone="sand" className="mt-1.5">Unpaid</Pill>}
                  </div>
                </div>
                {/* action rows */}
                <div className="mt-3 divide-y divide-line/70 border-t border-line/70">
                  <button onClick={() => openEdit(e)} className="flex w-full items-center gap-3 py-2.5 text-left transition-opacity hover:opacity-75">
                    <EditIcon size={16} className="text-forest" />
                    <span className="flex-1 text-[13.5px] font-medium text-ink">Edit Budget</span>
                    <span className="text-ink-soft">›</span>
                  </button>
                  <button onClick={() => openReschedule(e)} className="flex w-full items-center gap-3 py-2.5 text-left transition-opacity hover:opacity-75">
                    <CalendarIcon size={16} className="text-forest" />
                    <span className="flex-1 text-[13.5px] font-medium text-ink">Reschedule</span>
                    <span className="text-ink-soft">›</span>
                  </button>
                  <button
                    onClick={() => setCancelling(e)}
                    disabled={busy}
                    className="flex w-full items-center gap-3 py-2.5 text-left transition-opacity hover:opacity-75 disabled:opacity-50"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="text-risk">
                      <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6" />
                    </svg>
                    <span className="flex-1 text-[13.5px] font-medium text-ink">Cancel Event</span>
                    <span className="text-ink-soft">›</span>
                  </button>
                </div>
              </Card>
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
            </form>
          </div>
        </div>
      )}
      {/* cancel-event confirm sheet */}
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
