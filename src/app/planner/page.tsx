"use client";

import { useState, type FormEvent } from "react";
import { BottomNav, Card, Pill, PreviewBanner, PageTitle, rm, Loading, ErrorNote, Button } from "@/components/ui";
import { EmptyLeaves } from "@/components/illustrations";
import { PlusIcon, AlertIcon } from "@/components/icons";
import { useApp } from "@/lib/app-shell";
import {
  fetchEvents,
  createEvent,
  patchEvent,
  supabaseConfigured,
  type EventItem,
  type StateResponse,
} from "@/lib/client";
import { previewState } from "@/lib/preview";

const fmtDay = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { weekday: "short", day: "numeric", month: "short" });

export default function PlannerPage() {
  const { previewMode, refresh } = useApp();
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [busy, setBusy] = useState(false);

  // form state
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
      setError(err instanceof Error ? err.message : "Could not load events.");
    }
  };

  if (events === null && !error) void load();
  if (events === null) return error ? <div className="paper-texture min-h-dvh px-5"><ErrorNote message={error} onRetry={() => void load()} /></div> : <Loading />;

  const openAdd = () => {
    setName(""); setDate(""); setBudget(""); setPaid("0");
    setAdding(true);
  };

  const openEdit = (e: EventItem) => {
    setEditing(e);
    setName(e.name); setDate(e.date); setBudget(String(e.budget)); setPaid(String(e.paid));
  };

  const closeForm = () => { setAdding(false); setEditing(null); };

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const n = Number(budget);
    if (!name.trim()) return setError("Please give the event a name.");
    if (!date) return setError("Please pick a date.");
    if (isNaN(n) || n < 0) return setError("Please enter a valid budget.");
    setBusy(true);
    setError("");
    try {
      if (editing) {
        const paidNum = Number(paid) || 0;
        await patchEvent(editing.id, {
          name: name.trim(),
          date,
          budget: n,
          ...(paidNum !== editing.paid ? { } : {}),
        });
        // paid changes go through transactions in the backend; here we only allow budget/date/name edits
        if (paidNum !== editing.paid) {
          setError("Paid amounts are recorded as transactions — use Records to log the payment.");
        }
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
      if (!previewMode) void refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel the event.");
    } finally {
      setBusy(false);
    }
  };

  const planned = events.filter((e) => e.status === "planned");
  const past = events.filter((e) => e.status !== "planned");
  const unpaidReserved = planned.reduce((s, e) => s + Math.max(e.budget - e.paid, 0), 0);

  return (
    <div className="paper-texture min-h-dvh pb-28">
      <div className="mx-auto max-w-md px-5 pt-safe pt-4">
        <PageTitle title="Planner" />
        {previewMode && <div className="mt-3"><PreviewBanner /></div>}

        <Card className="mt-4 flex items-center justify-between px-4 py-3">
          <div>
            <p className="text-[13px] font-semibold text-ink">Reserved for upcoming events</p>
            <p className="text-[11.5px] text-ink-soft">Only the unpaid part is held back from safe-to-spend</p>
          </div>
          <span className="text-[16px] font-semibold text-forest">{rm(unpaidReserved)}</span>
        </Card>

        {error && !adding && !editing && <p className="mt-2 text-[12.5px] text-risk">{error}</p>}

        <div className="mt-4 space-y-2.5">
          {planned.length === 0 && (
            <Card className="px-4 py-8 text-center">
              <EmptyLeaves className="mx-auto w-36" />
              <p className="mt-1 text-[13px] text-ink-soft">No planned events yet. Add one with the + button.</p>
            </Card>
          )}
          {planned.map((e, i) => {
            const unpaid = Math.max(e.budget - e.paid, 0);
            return (
              <Card key={e.id} className="p-4" delay={i * 40}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-semibold text-ink">{e.name}</p>
                    <p className="mt-0.5 text-[12px] text-ink-soft">{fmtDay(e.date)}</p>
                  </div>
                  {unpaid > 0 ? (
                    <Pill tone="sand">{rm(unpaid)} unpaid</Pill>
                  ) : (
                    <Pill tone="sage">Paid</Pill>
                  )}
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-line/70 pt-2.5">
                  <p className="text-[13.5px] text-ink">
                    Budget <span className="font-semibold">{rm(e.budget)}</span>
                    <span className="text-[12px] text-ink-soft"> · paid {rm(e.paid)}</span>
                  </p>
                  <div className="flex gap-1.5">
                    <button onClick={() => openEdit(e)} className="rounded-full bg-sage-soft px-3.5 py-1.5 text-[12px] font-semibold text-forest transition-transform active:scale-95">
                      Edit
                    </button>
                    <button
                      onClick={() => void cancelEvent(e)}
                      disabled={busy}
                      className="rounded-full border border-line px-3.5 py-1.5 text-[12px] font-semibold text-ink-soft transition-colors hover:text-risk disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}

          {past.length > 0 && (
            <>
              <p className="px-1 pt-2 text-[11.5px] font-semibold uppercase tracking-wide text-ink-soft">Completed or cancelled</p>
              {past.map((e) => (
                <Card key={e.id} className="flex items-center justify-between px-4 py-3 opacity-70">
                  <div>
                    <p className="text-[13.5px] text-ink-soft">{e.name}</p>
                    <p className="text-[11.5px] text-ink-soft/80">{fmtDay(e.date)}</p>
                  </div>
                  <Pill tone="muted">{e.status}</Pill>
                </Card>
              ))}
            </>
          )}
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

      {/* add / edit sheet */}
      {(adding || editing) && (
        <div className="fixed inset-0 z-50 flex items-end bg-ink/30 backdrop-blur-[2px]" onClick={closeForm}>
          <div
            className="mx-auto w-full max-w-md rounded-t-3xl bg-card p-5 pb-28 animate-rise"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
            <h2 className="font-journal text-[18px] font-semibold text-ink">{editing ? "Edit event" : "New event"}</h2>
            {editing && (
              <p className="mt-1 flex items-center gap-1 text-[11.5px] text-warn">
                <AlertIcon size={12} /> Cancelling releases only the unpaid part of the budget.
              </p>
            )}
            <form onSubmit={submit} className="mt-4 space-y-3.5">
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Event name, e.g. KL competition"
                className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
              />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] text-ink focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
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
                {!editing && (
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
              {error && <p className="text-[12.5px] text-risk">{error}</p>}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Saving…" : editing ? "Save changes" : "Add event"}
              </Button>
            </form>
          </div>
        </div>
      )}
      <BottomNav />
    </div>
  );
}
