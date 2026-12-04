"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, BottomNav, PreviewBanner, rm, Loading, ErrorNote, Button } from "@/components/ui";
import { SegTabs } from "@/components/SegTabs";
import { PageHeader } from "@/components/PageHeader";
import { EmptyLeaves } from "@/components/illustrations";
import { CloseIcon } from "@/components/icons";
import { useApp } from "@/lib/app-shell";
import {
  fetchEvents,
  createEvent,
  patchEvent,
  fetchPeople,
  addPerson,
  updatePerson,
  deletePerson,
  fetchCalendar,
  parseCalendar,
  saveCalendarPeriods,
  deleteCalendarPeriod,
  type EventItem,
  type Person,
  type CalendarPeriod,
} from "@/lib/client";
import { previewState } from "@/lib/preview";
import { todayMY } from "@/lib/time";

// useSearchParams needs a Suspense boundary during prerendering
export default function PlannerPage() {
  return (
    <Suspense fallback={<Loading />}>
      <PlannerInner />
    </Suspense>
  );
}

const WD = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const dayNum = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const fmtShort = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-MY", { day: "numeric", month: "short" });
const fmtDay = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" });
const toUTC = (d: string) => new Date(`${d}T00:00:00Z`).getTime();
const daysBetween = (a: string, b: string) => Math.round((toUTC(b) - toUTC(a)) / 86400000);
const num = (raw: string) => Number(raw.replace(/[\s,]/g, ""));

// Accepts "YYYY-M-D", "D/M/YYYY", "D-M-YYYY"; pads to ISO "YYYY-MM-DD", null if not a real date.
function toIsoDate(input: string): string | null {
  const s = input.trim().replace(/-/g, "/").replace(/\./g, "/");
  const p = s.split("/").map((x) => x.trim());
  if (p.length !== 3 || p.some((x) => !/^\d{1,4}$/.test(x))) return null;
  const n = p.map(Number);
  let y: number, m: number, d: number;
  if (p[0].length === 4) [y, m, d] = n;
  else if (p[2].length === 4) [d, m, y] = n;
  else return null;
  if (y < 1000 || m < 1 || m > 12 || d < 1) return null;
  const utc = new Date(Date.UTC(y, m - 1, d));
  if (utc.getUTCFullYear() !== y || utc.getUTCMonth() !== m - 1 || utc.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

// Accepts "D/M", "D-M" or any full date toIsoDate reads; returns padded "MM-DD", null if not a real day/month (Feb 29 allowed).
function toMonthDay(input: string): string | null {
  const s = input.trim().replace(/-/g, "/").replace(/\./g, "/");
  const p = s.split("/").map((x) => x.trim());
  if (p.length === 2) {
    if (p.some((x) => !/^\d{1,2}$/.test(x))) return null;
    const [d, m] = p.map(Number);
    if (m < 1 || m > 12 || d < 1) return null;
    const utc = new Date(Date.UTC(2001, m - 1, d));
    if (!(d <= 29 && m === 2) && (utc.getUTCMonth() !== m - 1 || utc.getUTCDate() !== d)) return null;
    return `${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  const iso = toIsoDate(input);
  return iso ? iso.slice(5, 10) : null;
}

type Tab = "upcoming" | "calendar" | "mine";
type ItemKind = "once" | "yearly";
type UpcomingRow =
  | { kind: "plan"; id: string; name: string; date: string; budget: number; paid: number; event: EventItem }
  | { kind: "birthday"; id: string; name: string; date: string; budget: number; person: Person }
  | { kind: "holiday"; id: string; name: string; date: string };
type MineRow =
  | { kind: "once"; id: string; name: string; date: string; budget: number; paid: number; event: EventItem }
  | { kind: "yearly"; id: string; name: string; date: string; budget: number; person: Person };

function PlannerInner() {
  const { state, previewMode, refresh, loading: appLoading, malay } = useApp();
  const router = useRouter();
  const tabParam = useSearchParams().get("tab");
  const [tab, setTab] = useState<Tab>("upcoming");
  useEffect(() => {
    if (tabParam === "upcoming" || tabParam === "calendar" || tabParam === "mine") setTab(tabParam);
  }, [tabParam]);
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [periods, setPeriods] = useState<CalendarPeriod[] | null>(null);
  const [calText, setCalText] = useState("");
  const [calParsed, setCalParsed] = useState<CalendarPeriod[] | null>(null);
  const [calBusy, setCalBusy] = useState(false);
  const [hol, setHol] = useState({ name: "", date: "" });
  const [holErr, setHolErr] = useState("");
  const [holBusy, setHolBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busyPastId, setBusyPastId] = useState<string | null>(null);

  // item sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<"new" | "edit">("new");
  const [sheetKind, setSheetKind] = useState<ItemKind>("once");
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [item, setItem] = useState({ title: "", date: "", dayMonth: "", budget: "", paid: "" });
  const [sheetErr, setSheetErr] = useState("");
  const [savingItem, setSavingItem] = useState(false);

  // delete confirm sheet — covers my-items and calendar periods
  const [deleting, setDeleting] = useState<{ kind: ItemKind | "period"; id: string; name: string } | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  // "Didn't happen" confirm for an overdue plan
  const [cancellingPast, setCancellingPast] = useState<EventItem | null>(null);

  const load = async () => {
    try {
      setError("");
      if (previewMode) {
        setEvents(previewState().events);
        setPeople([
          {
            id: "bday1",
            name: previewState().birthdays[0]?.name ?? "Mum",
            relation: null,
            birth_month: 5,
            birth_day: 9,
            budget: 50,
            next: previewState().birthdays[0]?.date ?? todayMY(),
          },
        ]);
        setPeriods(
          previewState().holidays.map((h): CalendarPeriod => ({ kind: "holiday", label: h.name, start_date: h.date, end_date: h.date })),
        );
        return;
      }
      const [ev, pe, cal] = await Promise.all([fetchEvents(), fetchPeople(), fetchCalendar()]);
      setEvents(ev.events);
      setPeople(pe.people);
      setPeriods(cal.periods);
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        // no session — send the visitor to the sign-in flow
        router.replace("/welcome");
        return;
      }
      setError(e.message || "Could not load your plans.");
    }
  };

  // load after mount — calling setState during render throws (React rules)
  useEffect(() => {
    if (previewMode || !appLoading) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appLoading, previewMode]);

  // the backend's "today" is the Malaysian calendar date, not the server's UTC date
  const today = state?.today ?? todayMY();
  const planned = (events ?? []).filter((e) => e.status === "planned");

  // Overdue plans: date passed but still "planned", so their unpaid budget is still reserved until the user answers.
  // Kept above the loading early-return: hooks must not come after a conditional return.
  const overduePlans = useMemo(
    () => planned.filter((e) => e.date < today).sort((a, b) => a.date.localeCompare(b.date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events, today],
  );

  // ── Mobile-style semester card (Upcoming tab): current period + timeline bar ──
  const currentPeriod = useMemo(() => {
    const sorted = [...(periods ?? [])]
      .filter((p) => p.kind === "term" || p.kind === "exam")
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
    return sorted.find((p) => p.start_date <= today && p.end_date >= today) ?? sorted.find((p) => p.start_date > today) ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periods, today]);
  const nextBreak = useMemo(
    () => (periods ?? []).filter((p) => p.kind === "break" && p.start_date >= today).sort((a, b) => a.start_date.localeCompare(b.start_date))[0] ?? null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [periods, today],
  );
  // Timeline window: today-30 .. today+70 (101 days), drawn with UTC date math so no timezone shift.
  const winFrom = new Date(toUTC(today) - 30 * 86400000).toISOString().slice(0, 10);
  const winTo = new Date(toUTC(today) + 70 * 86400000).toISOString().slice(0, 10);
  const timelineBars = useMemo(() => {
    const colors: Record<CalendarPeriod["kind"], string> = { term: "#5C7550", break: "#F5D27A", exam: "#D9822B", holiday: "#A8BE97" };
    return (periods ?? [])
      .filter((p) => p.start_date <= winTo && p.end_date >= winFrom)
      .map((p) => {
        const start = p.start_date < winFrom ? winFrom : p.start_date;
        const end = p.end_date > winTo ? winTo : p.end_date;
        const from = Math.max(0, daysBetween(winFrom, start));
        const len = Math.max(1, daysBetween(start, end) + 1);
        return { key: p.id ?? `${p.kind}${p.start_date}`, color: colors[p.kind], left: (from / 101) * 100, width: (len / 101) * 100 };
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periods, winFrom, winTo]);

  if (events === null || people === null)
    return error ? (
      <div className="paper-texture min-h-dvh px-5"><ErrorNote message={error} onRetry={() => void load()} /></div>
    ) : (
      <Loading />
    );

  const upcomingRows: UpcomingRow[] = [
    ...planned
      .filter((e) => e.date >= today)
      .map((e): UpcomingRow => ({ kind: "plan", id: e.id, name: e.name, date: e.date, budget: e.budget, paid: e.paid, event: e })),
    ...people
      .filter((p) => p.next >= today)
      .map((p): UpcomingRow => ({ kind: "birthday", id: p.id, name: p.name, date: p.next, budget: p.budget, person: p })),
    ...(state?.holidays ?? [])
      .filter((h) => h.date >= today)
      .map((h): UpcomingRow => ({ kind: "holiday", id: `holiday-${h.date}-${h.name}`, name: h.name, date: h.date })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 12);

  const mineRows: MineRow[] = [
    ...planned.map((e): MineRow => ({ kind: "once", id: e.id, name: e.name, date: e.date, budget: e.budget, paid: e.paid, event: e })),
    ...people.map((p): MineRow => ({ kind: "yearly", id: p.id, name: p.name, date: p.next, budget: p.budget, person: p })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const openNewItem = (kind: ItemKind) => {
    setSheetMode("new");
    setSheetKind(kind);
    setEditingEvent(null);
    setEditingPerson(null);
    setItem({ title: "", date: "", dayMonth: "", budget: "", paid: "" });
    setSheetErr("");
    setSheetOpen(true);
  };

  const openEditEvent = (e: EventItem) => {
    setSheetMode("edit");
    setSheetKind("once");
    setEditingEvent(e);
    setEditingPerson(null);
    setItem({ title: e.name, date: e.date, dayMonth: "", budget: String(e.budget), paid: e.paid ? String(e.paid) : "" });
    setSheetErr("");
    setSheetOpen(true);
  };

  const openEditPerson = (p: Person) => {
    setSheetMode("edit");
    setSheetKind("yearly");
    setEditingEvent(null);
    setEditingPerson(p);
    setItem({ title: p.name, date: "", dayMonth: `${p.birth_day}/${p.birth_month}`, budget: String(p.budget), paid: "" });
    setSheetErr("");
    setSheetOpen(true);
  };

  const closeSheet = () => {
    setSheetOpen(false);
    setEditingEvent(null);
    setEditingPerson(null);
    setSheetErr("");
  };

  // A type change (once ↔ every year) can't edit in place, so create the new item first, then remove the old.
  const saveItem = async () => {
    const name = item.title.trim();
    const budget = num(item.budget);
    if (!name) return setSheetErr(malay ? "Sila isi tajuk." : "Please fill in the title.");
    if (!(Number.isFinite(budget) && budget > 0))
      return setSheetErr(malay ? "Sila masukkan bajet melebihi RM0." : "Please enter a budget above RM0.");
    setSavingItem(true);
    try {
      if (sheetKind === "once") {
        const date = toIsoDate(item.date);
        if (!date) {
          setSheetErr(malay ? "Sila masukkan tarikh sebenar, cth 20/12/2026." : "Please enter a real date, e.g. 20/12/2026.");
          return;
        }
        const paid = num(item.paid) || 0;
        if (item.paid.trim() !== "" && Number.isFinite(num(item.paid)) && num(item.paid) < 0) {
          setSheetErr(malay ? "Jumlah dibayar tidak boleh negatif." : "Already paid can't be negative.");
          return;
        }
        if (sheetMode === "edit" && editingEvent) {
          await patchEvent(editingEvent.id, { name, date, budget });
        } else if (sheetMode === "edit" && editingPerson) {
          await createEvent({ name, date, budget, paid });
          await deletePerson(editingPerson.id);
        } else {
          await createEvent({ name, date, budget, paid });
        }
      } else {
        const dm = toMonthDay(item.dayMonth);
        if (!dm) {
          setSheetErr(malay ? "Sila masukkan hari dan bulan sebenar, cth 5/3." : "Please enter a real day and month, e.g. 5/3.");
          return;
        }
        if (sheetMode === "edit" && editingPerson) {
          await updatePerson(editingPerson.id, { name, birthday: dm, budget });
        } else if (sheetMode === "edit" && editingEvent) {
          // type change: create the yearly item first, then cancel the old event
          await addPerson({ name, relation: "custom", birthday: dm, budget });
          await patchEvent(editingEvent.id, { status: "cancelled" });
        } else {
          await addPerson({ name, relation: "custom", birthday: dm, budget });
        }
      }
      closeSheet();
      await load();
      if (!previewMode) void refresh();
    } catch (err) {
      setSheetErr(err instanceof Error ? err.message : "Could not save this item.");
    } finally {
      setSavingItem(false);
    }
  };

  const runAfterChange = async () => {
    await load();
    if (!previewMode) void refresh();
  };

  const resolvePast = async (e: EventItem, status: "completed" | "cancelled") => {
    setBusyPastId(e.id);
    try {
      await patchEvent(e.id, { status });
      setCancellingPast(null);
      await runAfterChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the plan.");
    } finally {
      setBusyPastId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      if (deleting.kind === "once") await patchEvent(deleting.id, { status: "cancelled" });
      else if (deleting.kind === "yearly") await deletePerson(deleting.id);
      else await deleteCalendarPeriod(deleting.id);
      setDeleting(null);
      closeSheet();
      await runAfterChange();
    } catch (err) {
      setSheetErr(err instanceof Error ? err.message : "Could not delete this item.");
    } finally {
      setDeleteBusy(false);
    }
  };

  const askDelete = (kind: ItemKind, id: string, label: string) => {
    setSheetErr("");
    setDeleting({ kind, id, name: label });
  };

  // ── Calendar tab actions ─────────────────────────────────────────
  const readCalText = async () => {
    setCalBusy(true);
    setError("");
    try {
      const r = await parseCalendar({ text: calText });
      setCalParsed(r.periods);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read the calendar.");
    } finally {
      setCalBusy(false);
    }
  };

  const onCalPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCalBusy(true);
    setError("");
    try {
      const image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read the photo."));
        reader.readAsDataURL(file);
      });
      const r = await parseCalendar({ image });
      setCalParsed(r.periods);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read the calendar.");
    } finally {
      setCalBusy(false);
    }
  };

  const saveParsed = async () => {
    if (!calParsed) return;
    setCalBusy(true);
    setError("");
    try {
      if (previewMode) {
        setPeriods((prev) => [...(prev ?? []), ...calParsed]);
      } else {
        await saveCalendarPeriods(calParsed);
      }
      setCalParsed(null);
      setCalText("");
      await runAfterChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the dates.");
    } finally {
      setCalBusy(false);
    }
  };

  const addHoliday = async () => {
    const date = toIsoDate(hol.date);
    if (!date) {
      setHolErr(malay ? "Sila masukkan tarikh sebenar, cth 25/12/2026." : "Please enter a real date, e.g. 25/12/2026.");
      return;
    }
    setHolBusy(true);
    setHolErr("");
    setError("");
    const entry: CalendarPeriod = { kind: "holiday", label: hol.name.trim() || "Holiday", start_date: date, end_date: date };
    try {
      if (previewMode) {
        setPeriods((prev) => [...(prev ?? []), entry]);
      } else {
        await saveCalendarPeriods([entry]);
      }
      setHol({ name: "", date: "" });
      await runAfterChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the holiday.");
    } finally {
      setHolBusy(false);
    }
  };

  const tileBg = { plan: "bg-butter", birthday: "bg-peach", holiday: "bg-leaf" };

// Calendar period markers: small coloured dots instead of emoji icons.
const periodDot: Record<CalendarPeriod["kind"], string> = { break: "#F5D27A", exam: "#D9822B", holiday: "#8FAE7C", term: "#4F6B42" };

  const rowShell = (children: ReactNode, onClick?: () => void, key?: string) =>
    onClick ? (
      <div
        role="button"
        tabIndex={0}
        key={key}
        onClick={onClick}
        onKeyDown={(ev) => ev.key === "Enter" && onClick()}
        className="h-[62px] rounded-2xl bg-card px-3 shadow-card flex items-center gap-3 cursor-pointer transition-opacity hover:opacity-90"
      >
        {children}
      </div>
    ) : (
      <div key={key} className="h-[62px] rounded-2xl bg-card px-3 shadow-card flex items-center gap-3">
        {children}
      </div>
    );

  return (
    <div className="paper-texture min-h-dvh pb-28">
      <div className="mx-auto max-w-md px-5 pt-safe pt-4">
        <PageHeader
          title={malay ? "Perancang" : "Planner"}
          subtitle={
            malay
              ? "Rancangan, hari jadi, cuti dan semester anda, semua dikira dalam talian hayat."
              : "Plans, birthdays, holidays and your semester, all counted in your lifeline."
          }
          src="/assets/cukup/planner-calendar.webp"
          alt="Miniature calendar, sage backpack and desk plants"
        />
        {previewMode && <div className="relative z-10 mt-4"><PreviewBanner /></div>}

        {/* Upcoming / Calendar / My items toggle */}
        <div className="relative z-10 -mt-5">
          <SegTabs<Tab>
            value={tab}
            onChange={setTab}
            tabs={[
              { key: "upcoming", label: malay ? "Akan Datang" : "Upcoming" },
              { key: "calendar", label: malay ? "Kalendar" : "Calendar" },
              { key: "mine", label: malay ? "Barang Saya" : "My items" },
            ]}
          />
        </div>

        {error && <p className="mt-2 text-[12.5px] text-risk">{error}</p>}

        <div className="mt-4 space-y-3">
          {tab === "upcoming" && (
            <>
              {overduePlans.length > 0 && (
                <div className="rounded-[20px] bg-warn-bg p-4">
                  <p className="text-[14px] font-bold text-ink">{malay ? "Adakah ini sudah berlaku?" : "Did these happen?"}</p>
                  <p className="mt-0.5 text-[11.5px] text-ink-soft">
                    {malay ? "Sebelum anda jawab, bahagian belum dibayar masih diletakkan tepi." : "Until you answer, the unpaid part is still kept aside."}
                  </p>
                  <div className="mt-2 space-y-2">
                    {overduePlans.map((e) => (
                      <div key={e.id} className="flex items-center gap-2">
                        <p className="min-w-0 flex-1 truncate text-[13px] text-ink">
                          {malay ? `${e.name} adalah pada ${fmtDay(e.date)}.` : `${e.name} was on ${fmtDay(e.date)}.`}
                        </p>
                        <button
                          onClick={() => void resolvePast(e, "completed")}
                          disabled={busyPastId === e.id}
                          className="shrink-0 rounded-full bg-card px-3 py-1.5 text-[11.5px] font-bold text-forest-deep transition-opacity hover:opacity-80 disabled:opacity-50"
                        >
                          {malay ? "Ya, selesai" : "Yes, done"}
                        </button>
                        <button
                          onClick={() => { setSheetErr(""); setCancellingPast(e); }}
                          disabled={busyPastId === e.id}
                          className="shrink-0 rounded-full bg-card px-3 py-1.5 text-[11.5px] font-bold text-risk transition-opacity hover:opacity-80 disabled:opacity-50"
                        >
                          {malay ? "Tidak jadi" : "Didn't happen"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="relative z-10 rounded-[20px] bg-leaf p-3.5">
                {currentPeriod ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 flex-1 truncate text-[14.5px] font-bold text-ink">
                        {malay
                          ? `${currentPeriod.label ?? currentPeriod.kind} tamat ${fmtDay(currentPeriod.end_date)}`
                          : `${currentPeriod.label ?? currentPeriod.kind} ends ${fmtDay(currentPeriod.end_date)}`}
                      </p>
                      {nextBreak && (
                        <p className="shrink-0 text-[11.5px] text-forest-deep">
                          {malay ? `Cuti dari ${fmtDay(nextBreak.start_date)}` : `Break from ${fmtDay(nextBreak.start_date)}`}
                        </p>
                      )}
                    </div>
                    <div className="relative mt-2.5 h-[10px] rounded-[5px] bg-[rgba(34,39,31,0.1)]">
                      {timelineBars.map((b) => (
                        <div
                          key={b.key}
                          aria-hidden
                          className="absolute top-0 h-[10px] rounded-[5px]"
                          style={{ backgroundColor: b.color, left: `${b.left}%`, width: `${b.width}%` }}
                        />
                      ))}
                      <div
                        aria-hidden
                        className="absolute top-[-4px] h-[18px] w-[4px] rounded-[2px] bg-night"
                        style={{ left: `${(30 / 101) * 100}%` }}
                      />
                    </div>
                  </>
                ) : (
                  <button onClick={() => setTab("calendar")} className="text-left text-[13px] leading-[18px] text-ink-soft">
                    {malay ? "Tambah tarikh semester supaya bajet tahu bila perbelanjaan berubah." : "Add your semester dates so your budget knows when spending changes."}
                  </button>
                )}
              </div>

              <p className="pt-1 text-[11.5px] font-bold uppercase tracking-wide text-ink-soft">{malay ? "Akan Datang" : "Coming up"}</p>

              {upcomingRows.length === 0 && (
                <Card className="px-4 py-8 text-center">
                  <EmptyLeaves className="mx-auto w-36" />
                  <p className="mt-1 text-[13px] text-ink-soft">
                    {malay ? "Belum ada rancangan. Tambah satu dengan butang +." : "Nothing planned yet. Add one with the + button."}
                  </p>
                </Card>
              )}

              {upcomingRows.map((r) => {
                const sub =
                  r.kind === "plan"
                    ? malay
                      ? `Bajet ${rm(r.budget)} · dibayar ${rm(r.paid)}`
                      : `Budget ${rm(r.budget)} · paid ${rm(r.paid)}`
                    : r.kind === "birthday"
                      ? malay
                        ? `${rm(r.budget)} diletakkan tepi`
                        : `${rm(r.budget)} set aside`
                      : malay
                        ? "Cuti umum"
                        : "Public holiday";
                const unpaid = r.kind === "plan" ? Math.max(r.budget - r.paid, 0) : 0;
                const pill =
                  r.kind === "plan" && unpaid > 0 ? (
                    <span className="rounded-full bg-risk-bg px-2.5 py-1 text-[10.5px] font-semibold text-risk">{malay ? "Belum Bayar" : "Unpaid"}</span>
                  ) : r.kind === "birthday" ? (
                    <span className="rounded-full bg-peach/60 px-2.5 py-1 text-[10.5px] font-semibold text-ink">{malay ? "Hari Jadi" : "Birthday"}</span>
                  ) : (
                    <span className="rounded-full bg-leaf/50 px-2.5 py-1 text-[10.5px] font-semibold text-ink">{malay ? "Cuti" : "Holiday"}</span>
                  );
                return rowShell(
                  <>
                    <div className={`${tileBg[r.kind]} flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl`}>
                      <span className="text-[9px] font-bold uppercase leading-none text-ink-soft">{WD[dayNum(r.date)]}</span>
                      <span className="text-[16px] font-extrabold leading-tight text-ink">{Number(r.date.slice(8, 10))}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-bold text-ink">{r.name}</p>
                      <p className="mt-0.5 text-[12px] text-ink-soft">{sub}</p>
                    </div>
                    {pill}
                  </>,
                  r.kind === "plan" ? () => openEditEvent(r.event) : r.kind === "birthday" ? () => openEditPerson(r.person) : undefined,
                  r.id,
                );
              })}

              <button
                onClick={() => openNewItem("once")}
                className="mt-2 h-[52px] w-full rounded-full bg-ink text-[15px] font-bold text-cream transition-transform active:scale-[0.98]"
              >
                {malay ? "+ Tambah Rancangan" : "+ Add plan"}
              </button>
            </>
          )}

          {tab === "calendar" && (
            <>
              <Card className="space-y-2 p-4">
                <p className="text-[11.5px] font-bold uppercase tracking-wide text-ink-soft">
                  {malay ? "Kalendar akademik" : "Academic calendar"}
                </p>
                {(periods ?? []).map((p) => (
                  <div key={p.id ?? `${p.kind}-${p.start_date}`} className="flex items-center gap-2">
                    <p className="flex min-w-0 flex-1 items-center gap-2 truncate text-[15px] text-ink">
                      <span aria-hidden className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: periodDot[p.kind] }} />
                      <span className="truncate">
                        {p.label}: {fmtShort(p.start_date)} – {fmtShort(p.end_date)}
                      </span>
                    </p>
                    {p.id && (
                      <button
                        onClick={() => setDeleting({ kind: "period", id: p.id!, name: p.label })}
                        aria-label={malay ? `Buang ${p.label}` : `Delete ${p.label}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-sand/60 hover:text-risk"
                      >
                        <CloseIcon size={14} aria-hidden />
                      </button>
                    )}
                  </div>
                ))}

                <textarea
                  value={calText}
                  onChange={(e) => setCalText(e.target.value)}
                  rows={4}
                  placeholder={malay ? "Tampal kalendar akademik anda di sini…" : "Paste your academic calendar here…"}
                  className="mt-2 w-full rounded-xl border border-line bg-cream/60 p-3 text-[14px] text-ink outline-none placeholder:text-ink-soft focus:border-forest focus:ring-2 focus:ring-forest/20"
                />
                <Button variant="ghost" disabled={calBusy || calText.length < 20} onClick={() => void readCalText()}>
                  {calBusy ? (malay ? "Membaca…" : "Reading…") : malay ? "Baca untuk saya" : "Read it for me"}
                </Button>
                <Button variant="ghost" disabled={calBusy} onClick={() => fileRef.current?.click()}>
                  {malay ? "Baca dari foto" : "Read from a photo"}
                </Button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void onCalPhoto(e)} />

                {calParsed && (
                  <div className="mt-2 rounded-[14px] bg-cream/70 p-3">
                    <ul className="space-y-1.5">
                      {calParsed.map((p, i) => (
                        <li key={i} className="flex items-center gap-2 text-[13px] text-ink">
                          <span aria-hidden className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: periodDot[p.kind] }} />
                          {p.label}: {fmtShort(p.start_date)} – {fmtShort(p.end_date)}
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="mt-3 w-full"
                      disabled={calBusy || calParsed.length === 0}
                      onClick={() => void saveParsed()}
                    >
                      {calBusy
                        ? malay ? "Menyimpan…" : "Saving…"
                        : malay ? `Simpan ${calParsed.length} tempoh` : `Save ${calParsed.length} periods`}
                    </Button>
                  </div>
                )}
              </Card>

              <Card className="space-y-2 p-4">
                <p className="text-[11.5px] font-bold uppercase tracking-wide text-ink-soft">
                  {malay ? "Cuti umum (negeri anda)" : "Public holidays (your state)"}
                </p>
                {(state?.holidays ?? []).slice(0, 8).map((h) => (
                  <p key={`${h.date}-${h.name}`} className="text-[15px] text-ink">
                    {fmtShort(h.date)}  {h.name}
                  </p>
                ))}
                <div className="mt-2 flex gap-2">
                  <input
                    value={hol.date}
                    onChange={(e) => { setHol({ ...hol, date: e.target.value }); setHolErr(""); }}
                    placeholder={malay ? "Tarikh, cth 25/12/2026" : "Date (e.g. 25/12/2026)"}
                    className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                  />
                  <input
                    value={hol.name}
                    onChange={(e) => setHol({ ...hol, name: e.target.value })}
                    placeholder={malay ? "Nama cuti" : "Holiday name"}
                    className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                  />
                </div>
                {holErr && <p className="text-[12.5px] text-risk">{holErr}</p>}
                <Button variant="ghost" disabled={holBusy} onClick={() => void addHoliday()}>
                  {holBusy ? (malay ? "Menyimpan…" : "Saving…") : malay ? "Tambah cuti" : "Add holiday"}
                </Button>
              </Card>
            </>
          )}

          {tab === "mine" && (
            <>
              <button
                onClick={() => openNewItem("once")}
                className="h-[52px] w-full rounded-full bg-ink text-[15px] font-bold text-cream transition-transform active:scale-[0.98]"
              >
                {malay ? "+ Tambah Barang" : "+ Add item"}
              </button>

              {mineRows.length === 0 && (
                <p className="px-1 py-6 text-[13px] leading-relaxed text-ink-soft">
                  {malay
                    ? "Belum ada apa-apa di sini. Tambah rancangan, hari jadi atau apa-apa yang anda nak simpan untuknya."
                    : "Nothing here yet. Add a plan, a birthday or anything you want to save for."}
                </p>
              )}

              {mineRows.map((r) => (
                <div
                  key={`${r.kind}-${r.id}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => (r.kind === "once" ? openEditEvent(r.event) : openEditPerson(r.person))}
                  onKeyDown={(ev) => ev.key === "Enter" && (r.kind === "once" ? openEditEvent(r.event) : openEditPerson(r.person))}
                  className="h-[62px] rounded-2xl bg-card px-3 shadow-card flex items-center gap-3 cursor-pointer transition-opacity hover:opacity-90"
                >
                  <div className={`${r.kind === "once" ? "bg-butter" : "bg-peach"} flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl`}>
                    <span className="text-[9px] font-bold uppercase leading-none text-ink-soft">{WD[dayNum(r.date)]}</span>
                    <span className="text-[16px] font-extrabold leading-tight text-ink">{Number(r.date.slice(8, 10))}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-bold text-ink">{r.name}</p>
                    <p className="mt-0.5 truncate text-[12px] text-ink-soft">
                      {r.kind === "once"
                        ? malay
                          ? `${fmtShort(r.date)} · Bajet ${rm(r.budget)} · dibayar ${rm(r.paid)}`
                          : `${fmtShort(r.date)} · Budget ${rm(r.budget)} · paid ${rm(r.paid)}`
                        : malay
                          ? `Setiap tahun · ${fmtShort(r.date)} · ${rm(r.budget)} diletakkan tepi`
                          : `Every year · ${fmtShort(r.date)} · ${rm(r.budget)} set aside`}
                    </p>
                  </div>
                  <button
                    onClick={(ev) => {
                      ev.stopPropagation();
                      askDelete(r.kind, r.id, r.name);
                    }}
                    aria-label={malay ? `Buang ${r.name}` : `Delete ${r.name}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-sand/60 hover:text-risk"
                  >
                    <CloseIcon size={14} aria-hidden />
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* item sheet */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-ink/30 backdrop-blur-[2px]" onClick={closeSheet}>
          <div
            className="mx-auto w-full max-w-md rounded-t-3xl bg-card p-5 pb-28 animate-rise"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-extrabold tracking-tight text-ink">
                {sheetMode === "edit" ? (malay ? "Edit Barang" : "Edit item") : malay ? "Tambah Barang" : "Add item"}
              </h2>
              <button
                type="button"
                onClick={closeSheet}
                aria-label="Close"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-sand/60 hover:text-ink"
              >
                <CloseIcon size={14} aria-hidden />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void saveItem();
              }}
              className="mt-4 space-y-3.5"
            >
              {/* One time / Every year switch */}
              <SegTabs<ItemKind>
                size="sm"
                value={sheetKind}
                onChange={(k) => { setSheetKind(k); setSheetErr(""); }}
                tabs={[
                  { key: "once", label: malay ? "Sekali" : "One time" },
                  { key: "yearly", label: malay ? "Setiap Tahun" : "Every year" },
                ]}
              />

              <input
                autoFocus
                value={item.title}
                onChange={(e) => setItem({ ...item, title: e.target.value })}
                placeholder={malay ? "Contoh: Hari jadi Mak, Trip KL" : "Title (e.g. Mum birthday, KL trip)"}
                className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
              />

              {sheetKind === "once" ? (
                <>
                  <div>
                    <input
                      inputMode="text"
                      value={item.date}
                      onChange={(e) => setItem({ ...item, date: e.target.value })}
                      placeholder={malay ? "Tarikh, cth 2026-12-20" : "Date"}
                      className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                    />
                    <p className="mt-1 text-[11.5px] text-ink-soft">
                      {malay ? "cth 2026-12-20 atau 20/12/2026" : "e.g. 2026-12-20 or 20/12/2026"}
                    </p>
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] text-ink-soft">{malay ? "Bajet (RM)" : "Budget (RM)"}</label>
                    <input
                      inputMode="decimal"
                      value={item.budget}
                      onChange={(e) => setItem({ ...item, budget: e.target.value })}
                      placeholder={malay ? "cth. 150" : "e.g. 150"}
                      className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] font-semibold focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                    />
                  </div>
                  {sheetMode === "edit" && editingEvent ? (
                    <p className="text-[12px] text-ink-soft">
                      {malay
                        ? `Dibayar setakat ini: ${rm(editingEvent.paid)}. Untuk tambah bayaran, rekodkan dalam Rekod dan pilih rancangan ini.`
                        : `Paid so far: ${rm(editingEvent.paid)}. To add a payment, record it in Records and pick this plan.`}
                    </p>
                  ) : (
                    <div>
                      <label className="mb-1 block text-[12px] text-ink-soft">{malay ? "Sudah dibayar (RM, pilihan)" : "Already paid (RM, optional)"}</label>
                      <input
                        inputMode="decimal"
                        value={item.paid}
                        onChange={(e) => setItem({ ...item, paid: e.target.value })}
                        placeholder={malay ? "cth. 0" : "e.g. 0"}
                        className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] font-semibold focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                      />
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <input
                      inputMode="text"
                      value={item.dayMonth}
                      onChange={(e) => setItem({ ...item, dayMonth: e.target.value })}
                      placeholder={malay ? "Hari dan bulan" : "Day and month"}
                      className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                    />
                    <p className="mt-1 text-[11.5px] text-ink-soft">{malay ? "cth 5/3 untuk 5 Mac" : "e.g. 5/3 for 5 March"}</p>
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] text-ink-soft">{malay ? "Bajet (RM)" : "Budget (RM)"}</label>
                    <input
                      inputMode="decimal"
                      value={item.budget}
                      onChange={(e) => setItem({ ...item, budget: e.target.value })}
                      placeholder="150"
                      className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] font-semibold focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                    />
                  </div>
                </>
              )}

              {sheetErr && <p className="text-[12.5px] text-risk">{sheetErr}</p>}
              <button
                type="submit"
                disabled={savingItem}
                className="w-full rounded-full bg-forest py-3 text-[14.5px] font-semibold text-white shadow-card transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100"
              >
                {savingItem ? (malay ? "Menyimpan…" : "Saving…") : malay ? "Simpan" : "Save"}
              </button>
              <button
                type="button"
                onClick={closeSheet}
                className="w-full rounded-xl py-2.5 text-[13.5px] font-medium text-ink-soft transition-opacity hover:opacity-75"
              >
                {malay ? "Batal" : "Cancel"}
              </button>
              {sheetMode === "edit" && (editingEvent || editingPerson) && (
                <button
                  type="button"
                  onClick={() =>
                    editingEvent
                      ? askDelete("once", editingEvent.id, editingEvent.name)
                      : editingPerson
                        ? askDelete("yearly", editingPerson.id, editingPerson.name)
                        : undefined
                  }
                  disabled={savingItem}
                  className="w-full rounded-xl py-2.5 text-[13.5px] font-bold text-risk transition-opacity hover:opacity-75 disabled:opacity-50"
                >
                  {malay ? "Buang barang ini" : "Delete this item"}
                </button>
              )}
            </form>
          </div>
        </div>
      )}

      {/* delete confirm sheet */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-end bg-ink/30 backdrop-blur-[2px]" onClick={() => setDeleting(null)}>
          <div
            className="mx-auto w-full max-w-md rounded-t-3xl bg-card p-5 pb-10 animate-rise"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
            <h2 className="text-[18px] font-extrabold tracking-tight text-ink">{malay ? "Buang ini?" : "Delete this?"}</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
              {malay
                ? `${deleting.name} akan dibuang. Ini tidak boleh dibatalkan.`
                : `${deleting.name} will be removed. This cannot be undone.`}
            </p>
            <button
              onClick={() => void confirmDelete()}
              disabled={deleteBusy}
              className="mt-4 w-full rounded-full bg-risk py-3 text-[14.5px] font-semibold text-white transition-all duration-200 active:scale-[0.98] disabled:opacity-50"
            >
              {deleteBusy ? (malay ? "Membuang…" : "Deleting…") : malay ? "Buang" : "Delete"}
            </button>
            <button
              onClick={() => setDeleting(null)}
              disabled={deleteBusy}
              className="mt-2 w-full rounded-xl py-2.5 text-[13.5px] font-medium text-ink-soft transition-opacity hover:opacity-75 disabled:opacity-50"
            >
              {malay ? "Batal" : "Cancel"}
            </button>
          </div>
        </div>
      )}

      {/* "Didn't happen" confirm sheet for overdue plans */}
      {cancellingPast && (
        <div className="fixed inset-0 z-50 flex items-end bg-ink/30 backdrop-blur-[2px]" onClick={() => setCancellingPast(null)}>
          <div
            className="mx-auto w-full max-w-md rounded-t-3xl bg-card p-5 pb-10 animate-rise"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
            <h2 className="text-[18px] font-extrabold tracking-tight text-ink">{malay ? "Buang ini?" : "Delete this?"}</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
              {malay
                ? `${cancellingPast.name} akan dibuang. Ini tidak boleh dibatalkan.`
                : `${cancellingPast.name} will be removed. This cannot be undone.`}
            </p>
            <button
              onClick={() => void resolvePast(cancellingPast, "cancelled")}
              disabled={busyPastId === cancellingPast.id}
              className="mt-4 w-full rounded-full bg-risk py-3 text-[14.5px] font-semibold text-white transition-all duration-200 active:scale-[0.98] disabled:opacity-50"
            >
              {busyPastId === cancellingPast.id ? (malay ? "Membuang…" : "Deleting…") : malay ? "Buang" : "Delete"}
            </button>
            <button
              onClick={() => setCancellingPast(null)}
              disabled={busyPastId === cancellingPast.id}
              className="mt-2 w-full rounded-xl py-2.5 text-[13.5px] font-medium text-ink-soft transition-opacity hover:opacity-75 disabled:opacity-50"
            >
              {malay ? "Batal" : "Cancel"}
            </button>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}
