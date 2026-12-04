import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Icon } from "@/components/Icon";
import { MonthCalendar, calLocale } from "@/components/MonthCalendar";
import { Button, Card, Label, PH } from "@/components/ui";
import { PageHeader } from "@/components/PageHeader";
import { SegTabs } from "@/components/SegTabs";
import type { CalendarPeriod, Holiday, LifeEvent, Person } from "@/lib/cukup-api";
import { useSession } from "@/lib/session";
import { useT } from "@/lib/i18n";
import { api } from "@/lib/supabase";
import { todayMY } from "@/lib/today-cache";
import { C, fmtDay, rm, shadow } from "@/lib/theme";

type Tab = "upcoming" | "calendar" | "mine";
type UpcomingRow = { kind: "plan" | "birthday" | "holiday"; id: string | null; name: string; date: string; budget: number; paid: number };
type SheetKind = "once" | "yearly";
type SheetMode = "new" | "edit";
type MineRow = { key: string; kind: SheetKind; id: string; name: string; date: string; budget: number; paid: number; person?: Person };

const dayNum = (d: string) => Number(new Date(`${d}T00:00:00Z`).getUTCDay());
const WD = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const toUTC = (d: string) => new Date(`${d}T00:00:00Z`).getTime();
const daysBetween = (a: string, b: string) => Math.round((toUTC(b) - toUTC(a)) / 86400000);

// Accepts "YYYY-M-D", "YYYY/M/D", "D/M/YYYY", "D-M-YYYY"; pads to ISO "YYYY-MM-DD", null if not a real date.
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

// Accepts "D/M", "D-M", "DD/MM" or any full date toIsoDate reads; returns padded "MM-DD", null if not a real day/month (Feb 29 allowed).
function toMonthDay(input: string): string | null {
  const s = input.trim().replace(/-/g, "/").replace(/\./g, "/");
  const p = s.split("/").map((x) => x.trim());
  if (p.length === 2) {
    if (p.some((x) => !/^\d{1,2}$/.test(x))) return null;
    const [d, m] = p.map(Number);
    const utc = new Date(Date.UTC(2001, m - 1, d)); // non-leap year unless Feb 29, which Date.UTC(2000,...) would reject
    if (m < 1 || m > 12 || d < 1) return null;
    if (!(d <= 29 && m === 2) && (utc.getUTCMonth() !== m - 1 || utc.getUTCDate() !== d)) return null;
    return `${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  const iso = toIsoDate(input);
  return iso ? iso.slice(5, 10) : null;
}

// Plans that cost money (events, birthdays) and the days that change spending (semester, holidays).
export default function Planner() {
  const { refresh, state } = useSession();
  const tr = useT();
  const today = state?.today ?? todayMY();
  const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>("upcoming");
  useEffect(() => {
    if (tabParam === "upcoming" || tabParam === "calendar" || tabParam === "mine") setTab(tabParam);
  }, [tabParam]);
  const [events, setEvents] = useState<LifeEvent[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [periods, setPeriods] = useState<CalendarPeriod[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [calText, setCalText] = useState("");
  const [hol, setHol] = useState({ name: "", date: "" });
  const [parsed, setParsed] = useState<CalendarPeriod[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sheetErr, setSheetErr] = useState<string | null>(null);
  const num = (raw: string) => Number(raw.replace(/[\s,]/g, ""));
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<SheetMode>("new");
  const [sheetKind, setSheetKind] = useState<SheetKind>("once");
  const [editingEvent, setEditingEvent] = useState<LifeEvent | null>(null);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [item, setItem] = useState({ title: "", date: "", dayMonth: "", budget: "", paid: "" });
  const [savingItem, setSavingItem] = useState(false);
  const [busyPastId, setBusyPastId] = useState<string | null>(null);
  const [readingPhoto, setReadingPhoto] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const locale = calLocale(state?.profile.language);
  // shared wrapper: a failed save must tell the user, not die as an unhandled rejection
  async function run<T>(fn: () => Promise<T>, toSheet = false): Promise<T | null> {
    try {
      if (toSheet) setSheetErr(null);
      else setErr(null);
      return await fn();
    } catch (e) {
      const msg = (e as Error).message || "Something went wrong. Try again.";
      if (toSheet) setSheetErr(msg);
      else setErr(msg);
      return null;
    }
  }

  const [loadFailed, setLoadFailed] = useState(false);
  const load = useCallback(() => {
    const jobs = [
      api.events().then((x) => setEvents(x.events.filter((e) => e.status === "planned"))),
      api.people().then((x) => setPeople(x.people)),
      api.calendar().then((x) => setPeriods(x.periods)),
      api.holidays().then((x) => setHolidays(x.holidays)),
    ];
    Promise.allSettled(jobs).then((rs) => setLoadFailed(rs.some((r) => r.status === "rejected")));
  }, []);
  useFocusEffect(load);

  async function saveParsed() {
    if (!parsed) return;
    const ok = await run(() => api.addCalendar(parsed));
    if (!ok) return;
    setParsed(null);
    setCalText("");
    load();
    void refresh();
  }

  function openNewItem(kind: SheetKind) {
    setSheetMode("new");
    setSheetKind(kind);
    setEditingEvent(null);
    setEditingPerson(null);
    setItem({ title: "", date: "", dayMonth: "", budget: "", paid: "" });
    setSheetErr(null);
    setErr(null);
    setSheetOpen(true);
  }

  function openEditItem(kind: SheetKind, event: LifeEvent | null, person: Person | null) {
    setSheetMode("edit");
    setSheetKind(kind);
    setEditingEvent(event);
    setEditingPerson(person);
    if (event) setItem({ title: event.name, date: event.date, dayMonth: "", budget: String(event.budget), paid: event.paid ? String(event.paid) : "" });
    else if (person) setItem({ title: person.name, date: "", dayMonth: `${person.birth_day}/${person.birth_month}`, budget: String(person.budget), paid: "" });
    setSheetErr(null);
    setErr(null);
    setSheetOpen(true);
  }

  // A type change (once ↔ every year) can't edit in place, so create the new item first, then remove the old.
  async function saveItem() {
    const name = item.title.trim();
    const budget = num(item.budget);
    if (!name) {
      setSheetErr(tr.needTitle);
      return;
    }
    if (!item.budget.trim() || !Number.isFinite(budget) || budget <= 0) {
      setSheetErr(tr.needBudget);
      return;
    }
    if (sheetKind === "once" && (num(item.paid) || 0) < 0) {
      setSheetErr(tr.badPaid);
      return;
    }
    setSavingItem(true);
    let ok: boolean;
    if (sheetKind === "once") {
      const date = toIsoDate(item.date);
      if (!date) {
        setSavingItem(false);
        setSheetErr(tr.badDate);
        return;
      }
      const paid = num(item.paid) || 0;
      if (sheetMode === "edit" && editingEvent) {
        ok = await run(() => api.updateEvent(editingEvent.id, { name, date, budget }), true).then((r) => r !== null);
      } else if (sheetMode === "edit" && editingPerson) {
        const added = await run(() => api.addEvent({ name, date, budget, paid }), true);
        if (!added) { setSavingItem(false); return; }
        ok = await run(() => api.deletePerson(editingPerson.id), true).then((r) => r !== null);
      } else {
        ok = await run(() => api.addEvent({ name, date, budget, paid }), true).then((r) => r !== null);
      }
    } else {
      const dm = toMonthDay(item.dayMonth);
      if (!dm) {
        setSavingItem(false);
        setSheetErr(tr.badDayMonth);
        return;
      }
      if (sheetMode === "edit" && editingPerson) {
        ok = await run(() => api.updatePerson(editingPerson.id, { name, birthday: dm, budget }), true).then((r) => r !== null);
      } else if (sheetMode === "edit" && editingEvent) {
        // type change: create the yearly item first, then cancel the old event
        const added = await run(() => api.addPerson({ name, relation: "custom", birthday: dm, budget }), true);
        if (!added) {
          setSavingItem(false);
          return;
        }
        ok = await run(() => api.updateEvent(editingEvent.id, { status: "cancelled" }), true).then((r) => r !== null);
      } else {
        ok = await run(() => api.addPerson({ name, relation: "custom", birthday: dm, budget }), true).then((r) => r !== null);
      }
    }
    setSavingItem(false);
    if (!ok) return;
    setSheetOpen(false);
    setEditingEvent(null);
    setEditingPerson(null);
    load();
    void refresh();
  }

  // Overdue plans: date passed but still "planned", so their unpaid budget is still reserved until the user answers.
  const overduePlans = useMemo(() => events.filter((e) => e.date < today).sort((a, b) => a.date.localeCompare(b.date)), [events, today]);

  async function resolvePast(id: string, status: "completed" | "cancelled") {
    setBusyPastId(id);
    const ok = await run(() => api.updateEvent(id, { status }));
    setBusyPastId(null);
    if (!ok) return;
    load();
    void refresh();
  }

  function cancelPastPlan(e: LifeEvent) {
    Alert.alert(tr.deleteItemTitle, tr.deleteItemBody(e.name), [
      { text: tr.cancelBtn, style: "cancel" },
      { text: tr.planDidntHappen, style: "destructive", onPress: () => void resolvePast(e.id, "cancelled") },
    ]);
  }

  function deleteItem(kind: SheetKind, id: string, label: string) {
    Alert.alert(tr.deleteItemTitle, tr.deleteItemBody(label), [
      { text: tr.cancelBtn, style: "cancel" },
      {
        text: tr.deleteBtn,
        style: "destructive",
        onPress: () => {
          void run<unknown>(() => (kind === "once" ? api.updateEvent(id, { status: "cancelled" }) : api.deletePerson(id))).then((ok) => {
            if (!ok) return;
            setSheetOpen(false);
            setEditingEvent(null);
            setEditingPerson(null);
            load();
            void refresh();
          });
        },
      },
    ]);
  }

  function deleteCalendarPeriod(id: string, label: string | null, kind: string) {
    Alert.alert(tr.deleteItemTitle, tr.deleteItemBody(label ?? kind), [
      { text: tr.cancelBtn, style: "cancel" },
      {
        text: tr.deleteBtn,
        style: "destructive",
        onPress: () => {
          void run(() => api.deleteCalendar(id)).then((ok) => {
            if (!ok) return;
            load();
            void refresh();
          });
        },
      },
    ]);
  }

  // Semester card: only term/exam periods count; the period covering today, or the next one starting later.
  const current = useMemo(() => {
    const sorted = periods.filter((p) => p.kind === "term" || p.kind === "exam").sort((a, b) => a.start_date.localeCompare(b.start_date));
    return sorted.find((p) => p.start_date <= today && p.end_date >= today) ?? sorted.find((p) => p.start_date > today) ?? null;
  }, [periods, today]);
  const nextBreak = useMemo(
    () => periods.filter((p) => p.kind === "break" && p.start_date >= today).sort((a, b) => a.start_date.localeCompare(b.start_date))[0] ?? null,
    [periods, today],
  );

  // Timeline window: today-30 .. today+70 (101 days), drawn with UTC date math so no timezone shift.
  const winFromStr = new Date(toUTC(today) - 30 * 86400000).toISOString().slice(0, 10);
  const winToStr = new Date(toUTC(today) + 70 * 86400000).toISOString().slice(0, 10);
  const WIN = 101;
  const bars = useMemo(() => {
    const colors: Record<CalendarPeriod["kind"], string> = { term: C.forestDeep, break: "#F5D27A", exam: C.amber, holiday: C.sage };
    return periods
      .filter((p) => p.start_date <= winToStr && p.end_date >= winFromStr)
      .map((p) => {
        const start = p.start_date < winFromStr ? winFromStr : p.start_date;
        const end = p.end_date > winToStr ? winToStr : p.end_date;
        const from = Math.max(0, daysBetween(winFromStr, start));
        const len = Math.max(1, daysBetween(start, end) + 1);
        return { key: p.id ?? `${p.kind}${p.start_date}`, color: colors[p.kind], left: (from / WIN) * 100, width: (len / WIN) * 100 };
      });
  }, [periods, winFromStr, winToStr]);

  const upcoming = useMemo<UpcomingRow[]>(() => {
    const rows: UpcomingRow[] = [
      ...events.map((e) => ({ kind: "plan" as const, id: e.id, name: e.name, date: e.date, budget: e.budget, paid: e.paid })),
      ...people.map((p) => ({ kind: "birthday" as const, id: p.id, name: p.name, date: p.next, budget: p.budget, paid: 0 })),
      ...holidays.map((h) => ({ kind: "holiday" as const, id: null, name: h.name, date: h.date, budget: 0, paid: 0 })),
    ];
    return rows.filter((r) => r.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12);
  }, [events, people, holidays, today]);

  // My items: every planned event and person, sorted by next occurrence.
  const mine = useMemo<MineRow[]>(() => {
    const rows: MineRow[] = [
      ...events.map((e) => ({ key: `e-${e.id}`, kind: "once" as const, id: e.id, name: e.name, date: e.date, budget: e.budget, paid: e.paid })),
      ...people.map((p) => ({ key: `p-${p.id}`, kind: "yearly" as const, id: p.id, name: p.name, date: p.next, budget: p.budget, paid: 0, person: p })),
    ];
    return rows.sort((a, b) => a.date.localeCompare(b.date));
  }, [events, people]);

  // One dot per calendar day, from ALL items (not the capped "Coming up" list) so later months still show dots.
  // Tiers written lowest priority first, so event > birthday > holiday > period.
  const marks = useMemo(() => {
    const m: Record<string, string> = {};
    const put = (iso: string, color: string) => { m[iso] = color; };
    for (const p of periods) {
      if (p.kind !== "break" && p.kind !== "exam") continue;
      const color = p.kind === "break" ? C.sage : C.risk;
      for (let t = toUTC(p.start_date); t <= toUTC(p.end_date); t += 86400000) put(new Date(t).toISOString().slice(0, 10), color);
    }
    for (const h of holidays) put(h.date, C.amber);
    for (const p of people) put(p.next, C.warn);
    for (const e of events) put(e.date, C.forest);
    return m;
  }, [periods, holidays, people, events]);

  const visibleRows = useMemo(() => (selectedDay ? upcoming.filter((r) => r.date === selectedDay) : upcoming), [upcoming, selectedDay]);

  const tileBg = { plan: C.butter, birthday: C.peach, holiday: C.leaf };
  // colored dot instead of an emoji per calendar period kind (break/exam/holiday/term)
  const kindDot: Record<CalendarPeriod["kind"], string> = { break: C.sage, exam: C.warn, holiday: C.amber, term: C.forest };
  const inputStyle = { backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, fontSize: 16, color: C.ink } as const;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.page }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
        <View style={{ paddingHorizontal: 20 }}>
          <PageHeader title={tr.planner} subtitle={tr.plannerSub} image={require("../../../assets/cukup/planner-calendar.webp")} />
        </View>
        <View style={{ paddingHorizontal: 20, gap: 14 }}>
          {loadFailed && (
            <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 14, gap: 10, alignItems: "center" }}>
              <Text style={{ fontSize: 13, color: C.inkSoft, textAlign: "center" }}>{tr.loadFailed}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr.tryAgain}
                onPress={load}
                style={{ borderRadius: 999, backgroundColor: C.forest, paddingHorizontal: 18, paddingVertical: 8 }}
              >
                <Text style={{ fontSize: 13, fontWeight: "700", color: "#fff" }}>{tr.tryAgain}</Text>
              </Pressable>
            </View>
          )}
          {err && <Text style={{ color: C.risk, fontSize: 13 }}>{err}</Text>}

          <SegTabs
            tabs={[
              { key: "upcoming" as Tab, label: tr.tabUpcoming },
              { key: "calendar" as Tab, label: tr.tabCalendar },
              { key: "mine" as Tab, label: tr.tabMine },
            ]}
            value={tab}
            onChange={setTab}
          />

          {tab === "upcoming" && (
            <View style={{ gap: 14 }}>
              <Card style={{ borderRadius: 20 }}>
                <MonthCalendar
                  locale={locale}
                  marks={marks}
                  value={selectedDay}
                  onSelect={(iso) => setSelectedDay((d) => (d === iso ? null : iso))}
                />
              </Card>
              {overduePlans.length > 0 && (
                <View style={{ backgroundColor: C.warnBg, borderRadius: 18, padding: 14, gap: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: C.ink }}>{tr.pastPlansTitle}</Text>
                  <Text style={{ fontSize: 11.5, color: C.inkSoft }}>{tr.pastPlanHint}</Text>
                  {overduePlans.map((e) => (
                    <View key={e.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Text style={{ fontSize: 13, color: C.ink, flex: 1 }} numberOfLines={1}>
                        {tr.pastPlanBody(e.name, fmtDay(e.date))}
                      </Text>
                      <Pressable
                        onPress={() => void resolvePast(e.id, "completed")}
                        disabled={busyPastId === e.id}
                        accessibilityRole="button"
                        style={{ backgroundColor: C.card, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, opacity: busyPastId === e.id ? 0.5 : 1 }}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: "700", color: C.forestDeep }}>{tr.planDone}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => cancelPastPlan(e)}
                        disabled={busyPastId === e.id}
                        accessibilityRole="button"
                        style={{ backgroundColor: C.card, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, opacity: busyPastId === e.id ? 0.5 : 1 }}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: "700", color: C.risk }}>{tr.planDidntHappen}</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
              <View style={{ backgroundColor: C.leaf, borderRadius: 20, padding: 14, gap: 10 }}>
                {current ? (
                  <>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <Text style={{ fontSize: 14.5, fontWeight: "700", color: C.ink, flexShrink: 1 }} numberOfLines={1}>
                        {tr.semesterEnds(current.label ?? current.kind, fmtDay(current.end_date))}
                      </Text>
                      {nextBreak && <Text style={{ fontSize: 11.5, color: C.forestDeep }}>{tr.breakFrom(fmtDay(nextBreak.start_date))}</Text>}
                    </View>
                    <View style={{ height: 10, borderRadius: 5, backgroundColor: "rgba(34,39,31,0.1)" }}>
                      {bars.map((b) => (
                        <View
                          key={b.key}
                          style={{ position: "absolute", top: 0, height: 10, borderRadius: 5, backgroundColor: b.color, left: `${b.left}%`, width: `${b.width}%` }}
                        />
                      ))}
                      <View style={{ position: "absolute", top: -4, width: 4, height: 18, borderRadius: 2, backgroundColor: C.night, left: `${(30 / 101) * 100}%` }} />
                    </View>
                  </>
                ) : (
                  <Pressable onPress={() => setTab("calendar")} accessibilityRole="button">
                    <Text style={{ fontSize: 13, color: C.inkSoft, lineHeight: 18 }}>{tr.noSemester}</Text>
                  </Pressable>
                )}
              </View>

              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <Label>{tr.comingUp}</Label>
                  {selectedDay && (
                    <Pressable onPress={() => setSelectedDay(null)} hitSlop={8} accessibilityRole="button" style={{ borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                      <Text style={{ fontSize: 11.5, fontWeight: "700", color: C.forestDeep }}>{tr.showAll}</Text>
                    </Pressable>
                  )}
                </View>
                {!selectedDay && upcoming.length === 0 && <Text style={{ fontSize: 13, color: C.inkSoft, lineHeight: 18 }}>{tr.noUpcoming}</Text>}
                {selectedDay && visibleRows.length === 0 && <Text style={{ fontSize: 13, color: C.inkSoft, lineHeight: 18 }}>{tr.nothingThatDay}</Text>}
                {visibleRows.map((r, i) => (
                  <Pressable
                    key={`${r.kind}-${r.name}-${r.date}-${i}`}
                    onPress={
                      r.kind === "plan" && r.id
                        ? () => { const e = events.find((ev) => ev.id === r.id); if (e) openEditItem("once", e, null); }
                        : r.kind === "birthday" && r.id
                          ? () => { const p = people.find((per) => per.id === r.id); if (p) openEditItem("yearly", null, p); }
                          : undefined
                    }
                    style={({ pressed }) => ({ height: 62, borderRadius: 18, backgroundColor: C.card, ...shadow, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 12, opacity: pressed ? 0.85 : 1 })}
                  >
                    <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: tileBg[r.kind], alignItems: "center", justifyContent: "center" }}>
                      <Text style={{ fontSize: 9, fontWeight: "700", color: C.inkSoft }}>{WD[dayNum(r.date)]}</Text>
                      <Text style={{ fontSize: 16, fontWeight: "800", color: C.ink }}>{Number(r.date.slice(8, 10))}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: "700", color: C.ink }} numberOfLines={1}>{r.name}</Text>
                      <Text style={{ fontSize: 11, color: C.inkSoft }} numberOfLines={1}>
                        {r.kind === "plan" ? tr.budgetPaid(rm(r.budget), rm(r.paid)) : r.kind === "birthday" ? tr.setAside(rm(r.budget)) : tr.publicHoliday}
                      </Text>
                    </View>
                    {r.kind === "plan" && r.paid < r.budget && (
                      <View style={{ backgroundColor: C.riskBg, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}>
                        <Text style={{ fontSize: 10.5, fontWeight: "700", color: C.risk }}>{tr.unpaid}</Text>
                      </View>
                    )}
                    {r.kind === "birthday" && (
                      <View style={{ backgroundColor: C.peach, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}>
                        <Text style={{ fontSize: 10.5, fontWeight: "700", color: C.ink }}>{tr.birthdayTag}</Text>
                      </View>
                    )}
                    {r.kind === "holiday" && (
                      <View style={{ backgroundColor: C.leaf, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}>
                        <Text style={{ fontSize: 10.5, fontWeight: "700", color: C.ink }}>{tr.holidayTag}</Text>
                      </View>
                    )}
                  </Pressable>
                ))}
              </View>

              <Pressable
                onPress={() => openNewItem("once")}
                style={({ pressed }) => ({ width: "100%", height: 52, borderRadius: 26, backgroundColor: C.night, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1, marginTop: 6 })}
              >
                <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>{tr.addPlanManual}</Text>
              </Pressable>
            </View>
          )}

          {tab === "calendar" && (
            <>
              <Card style={{ borderRadius: 20 }}>
                <Label>{tr.calTitle}</Label>
                {periods.map((p) => (
                  <View key={p.id ?? p.start_date} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: kindDot[p.kind] }} />
                      <Text style={{ color: C.ink, fontSize: 15, flexShrink: 1 }}>
                        {p.label ?? p.kind}: {fmtDay(p.start_date)} – {fmtDay(p.end_date)}
                      </Text>
                    </View>
                    {p.id && (
                      <Pressable
                        onPress={() => deleteCalendarPeriod(p.id!, p.label, p.kind)}
                        hitSlop={10}
                        accessibilityLabel={`${tr.deleteBtn} ${p.label ?? p.kind}`}
                        style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" }}
                      >
                        <Icon name="close" color={C.inkSoft} size={16} />
                      </Pressable>
                    )}
                  </View>
                ))}
                <TextInput style={{ ...{ minHeight: 80 }, ...inputStyle }} multiline placeholder={tr.calPastePh} placeholderTextColor={PH} value={calText} onChangeText={setCalText} />
                <Button title={tr.readForMe} variant="ghost" onPress={() => void run(() => api.parseCalendar({ text: calText })).then((r) => r && setParsed(r.periods))} disabled={calText.length < 20} />
                {parsed && (
                  <View style={{ gap: 4 }}>
                    {parsed.map((p, i) => <Text key={i} style={{ color: C.ink }}>{p.kind}: {p.start_date} – {p.end_date} {p.label ?? ""}</Text>)}
                    <Button title={tr.savePeriods(parsed.length)} onPress={saveParsed} disabled={parsed.length === 0} />
                  </View>
                )}
                <Button
                  title={readingPhoto ? tr.sending : tr.readPhoto}
                  variant="ghost"
                  disabled={readingPhoto}
                  onPress={() => {
                    if (readingPhoto) return;
                    setReadingPhoto(true);
                    setErr(null);
                    void (async () => {
                      try {
                        // quality + downscale keep the base64 upload small enough for the server
                        // imageMaxWidth/Height is only honoured by picker versions that support it
                        const options: ImagePicker.ImagePickerOptions & { imageMaxWidth?: number; imageMaxHeight?: number } = {
                          mediaTypes: ["images"],
                          base64: true,
                          quality: 0.5,
                          imageMaxWidth: 1600,
                          imageMaxHeight: 1600,
                        };
                        const r = await ImagePicker.launchImageLibraryAsync(options);
                        const a = r.canceled ? null : r.assets[0];
                        if (!a?.base64) return;
                        const res = await api.parseCalendar({ image: `data:${a.mimeType ?? "image/jpeg"};base64,${a.base64}` });
                        setParsed(res.periods);
                      } catch (e) {
                        setErr((e as Error).message || tr.photoTooBig);
                      } finally {
                        setReadingPhoto(false);
                      }
                    })();
                  }}
                />
              </Card>

              <Card style={{ borderRadius: 20 }}>
                <Label>{tr.holidaysTitle}</Label>
                {holidays.slice(0, 8).map((h) => <Text key={h.date + h.name} style={{ color: C.ink, fontSize: 15 }}>{fmtDay(h.date)}  {h.name}</Text>)}
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TextInput style={{ ...inputStyle, flex: 1 }} placeholder={tr.calDatePh} placeholderTextColor={PH} value={hol.date} onChangeText={(v) => setHol({ ...hol, date: v })} />
                  <TextInput style={{ ...inputStyle, flex: 1 }} placeholder={tr.calNamePh} placeholderTextColor={PH} value={hol.name} onChangeText={(v) => setHol({ ...hol, name: v })} />
                </View>
                <Button
                  title={tr.addHoliday}
                  variant="ghost"
                  disabled={!toIsoDate(hol.date)}
                  onPress={() => {
                    const date = toIsoDate(hol.date);
                    if (!date) {
                      setErr(tr.badDate);
                      return;
                    }
                    void run(async () => {
                      await api.addCalendar([{ kind: "holiday", label: hol.name || "Holiday", start_date: date, end_date: date }]);
                      setHol({ name: "", date: "" });
                      load();
                      void refresh();
                    });
                  }}
                />
              </Card>
            </>
          )}

          {tab === "mine" && (
            <View style={{ gap: 8 }}>
              <Pressable
                onPress={() => openNewItem("once")}
                style={({ pressed }) => ({ width: "100%", height: 52, borderRadius: 26, backgroundColor: C.night, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 })}
              >
                <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>{tr.addItem}</Text>
              </Pressable>
              {mine.length === 0 && <Text style={{ fontSize: 13, color: C.inkSoft, lineHeight: 18 }}>{tr.noItems}</Text>}
              {mine.map((r) => (
                <Pressable
                  key={r.key}
                  onPress={() => (r.kind === "once" ? openEditItem("once", events.find((ev) => ev.id === r.id) ?? null, null) : openEditItem("yearly", null, r.person ?? null))}
                  style={({ pressed }) => ({ height: 62, borderRadius: 18, backgroundColor: C.card, ...shadow, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 12, opacity: pressed ? 0.85 : 1 })}
                >
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: r.kind === "once" ? C.butter : C.peach, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontSize: 9, fontWeight: "700", color: C.inkSoft }}>{WD[dayNum(r.date)]}</Text>
                    <Text style={{ fontSize: 16, fontWeight: "800", color: C.ink }}>{Number(r.date.slice(8, 10))}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: "700", color: C.ink }} numberOfLines={1}>{r.name}</Text>
                    <Text style={{ fontSize: 11, color: C.inkSoft }} numberOfLines={1}>
                      {r.kind === "once" ? `${fmtDay(r.date)} · ${tr.budgetPaid(rm(r.budget), rm(r.paid))}` : `${tr.everyYear(fmtDay(r.date))} · ${tr.setAside(rm(r.budget))}`}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => deleteItem(r.kind, r.id, r.name)}
                    hitSlop={10}
                    accessibilityLabel={`${tr.deleteBtn} ${r.name}`}
                    style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" }}
                  >
                    <Icon name="close" color={C.inkSoft} size={16} />
                  </Pressable>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <Modal transparent animationType="slide" visible={sheetOpen} onRequestClose={() => { setSheetErr(null); setSheetOpen(false); }}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
          <Pressable style={{ flex: 1 }} onPress={() => { setSheetErr(null); setSheetOpen(false); }} accessibilityLabel={tr.cancelBtn} />
          <View style={{ backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 17, fontWeight: "800", color: C.ink }}>{sheetMode === "edit" ? tr.editItem : tr.addItem}</Text>
              <Pressable
                onPress={() => { setSheetErr(null); setSheetOpen(false); }}
                accessibilityLabel={tr.cancelBtn}
                hitSlop={10}
                style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: C.page }}
              >
                <Icon name="close" color={C.inkSoft} size={16} />
              </Pressable>
            </View>
            <SegTabs
              tabs={[
                { key: "once" as SheetKind, label: tr.repeatOnce },
                { key: "yearly" as SheetKind, label: tr.repeatYearly },
              ]}
              value={sheetKind}
              onChange={(k) => { setSheetKind(k); setSheetErr(null); }}
            />
            <TextInput
              style={inputStyle}
              placeholder={tr.itemTitle}
              placeholderTextColor={PH}
              value={item.title}
              onChangeText={(v) => setItem({ ...item, title: v })}
            />
            {sheetKind === "once" ? (
              <View style={{ gap: 4 }}>
                <TextInput
                  style={inputStyle}
                  placeholder={tr.planDate}
                  placeholderTextColor={PH}
                  value={item.date}
                  onChangeText={(v) => setItem({ ...item, date: v })}
                />
                <Text style={{ fontSize: 12, color: C.inkSoft }}>{tr.planDateHint}</Text>
              </View>
            ) : (
              <View style={{ gap: 4 }}>
                <TextInput
                  style={inputStyle}
                  placeholder={tr.itemDateYearly}
                  placeholderTextColor={PH}
                  value={item.dayMonth}
                  onChangeText={(v) => setItem({ ...item, dayMonth: v })}
                />
                <Text style={{ fontSize: 12, color: C.inkSoft }}>{tr.itemDateYearlyHint}</Text>
              </View>
            )}
            <TextInput
              style={inputStyle}
              placeholder={tr.planBudget}
              placeholderTextColor={PH}
              keyboardType="decimal-pad"
              value={item.budget}
              onChangeText={(v) => setItem({ ...item, budget: v })}
            />
            {sheetKind === "once" && (
              sheetMode === "edit" && editingEvent ? (
                <Text style={{ fontSize: 12, color: C.inkSoft }}>{tr.paidFromRecords(rm(editingEvent.paid))}</Text>
              ) : (
                <TextInput
                  style={inputStyle}
                  placeholder={tr.planPaid}
                  placeholderTextColor={PH}
                  keyboardType="decimal-pad"
                  value={item.paid}
                  onChangeText={(v) => setItem({ ...item, paid: v })}
                />
              )
            )}
            {sheetErr && <Text style={{ color: C.risk, fontSize: 13 }}>{sheetErr}</Text>}
            <Button title={tr.saveItem} onPress={() => void saveItem()} disabled={savingItem} />
            <Pressable
              onPress={() => { setSheetErr(null); setSheetOpen(false); }}
              hitSlop={10}
              style={{ alignItems: "center", paddingVertical: 6 }}
              accessibilityLabel={tr.cancelBtn}
            >
              <Text style={{ color: C.inkSoft, fontWeight: "700", fontSize: 14 }}>{tr.cancelBtn}</Text>
            </Pressable>
            {sheetMode === "edit" && (editingEvent || editingPerson) && (
              <Pressable
                onPress={() => {
                  if (editingEvent) deleteItem("once", editingEvent.id, editingEvent.name);
                  else if (editingPerson) deleteItem("yearly", editingPerson.id, editingPerson.name);
                }}
                hitSlop={10}
                style={{ alignItems: "center", paddingVertical: 6 }}
              >
                <Text style={{ color: C.risk, fontWeight: "700", fontSize: 14 }}>{tr.deleteItem}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
