import { useCallback, useMemo, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Button, Card, Label } from "@/components/ui";
import { PageHeader } from "@/components/PageHeader";
import { SegTabs } from "@/components/SegTabs";
import type { CalendarPeriod, Holiday, LifeEvent, Person } from "@/lib/cukup-api";
import { useSession } from "@/lib/session";
import { useT } from "@/lib/i18n";
import { api } from "@/lib/supabase";
import { C, fmtDay, rm, shadow } from "@/lib/theme";

type Tab = "upcoming" | "calendar" | "people";
type UpcomingRow = { kind: "plan" | "birthday" | "holiday"; id: string | null; name: string; date: string; budget: number; paid: number };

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

// Plans that cost money (events, birthdays) and the days that change spending (semester, holidays).
export default function Planner() {
  const { refresh, state } = useSession();
  const tr = useT();
  const router = useRouter();
  const today = state?.today ?? new Date().toISOString().slice(0, 10);
  const [tab, setTab] = useState<Tab>("upcoming");
  const [events, setEvents] = useState<LifeEvent[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [periods, setPeriods] = useState<CalendarPeriod[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [bday, setBday] = useState({ name: "", date: "", budget: "" });
  const [calText, setCalText] = useState("");
  const [hol, setHol] = useState({ name: "", date: "" });
  const [parsed, setParsed] = useState<CalendarPeriod[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<LifeEvent | null>(null);
  const [plan, setPlan] = useState({ name: "", date: "", budget: "", paid: "" });
  const [savingPlan, setSavingPlan] = useState(false);
  // shared wrapper: a failed save must tell the user, not die as an unhandled rejection
  async function run<T>(fn: () => Promise<T>): Promise<T | null> {
    try {
      setErr(null);
      return await fn();
    } catch (e) {
      setErr((e as Error).message || "Something went wrong. Try again.");
      return null;
    }
  }

  const load = useCallback(() => {
    api.events().then((x) => setEvents(x.events.filter((e) => e.status === "planned"))).catch(() => undefined);
    api.people().then((x) => setPeople(x.people)).catch(() => undefined);
    api.calendar().then((x) => setPeriods(x.periods)).catch(() => undefined);
    api.holidays().then((x) => setHolidays(x.holidays)).catch(() => undefined);
  }, []);
  useFocusEffect(load);

  async function addBirthday() {
    const ok = await run(() => api.addPerson({ name: bday.name, birthday: bday.date, budget: Number(bday.budget) || 0 }));
    if (!ok) return;
    setBday({ name: "", date: "", budget: "" });
    load();
    void refresh();
  }

  async function saveParsed() {
    if (!parsed) return;
    const ok = await run(() => api.addCalendar(parsed));
    if (!ok) return;
    setParsed(null);
    setCalText("");
    load();
    void refresh();
  }

  function openAddPlan() {
    setEditing(null);
    setPlan({ name: "", date: "", budget: "", paid: "" });
    setSheetOpen(true);
  }

  function openEditPlan(e: LifeEvent) {
    setEditing(e);
    setPlan({ name: e.name, date: e.date, budget: String(e.budget), paid: e.paid ? String(e.paid) : "" });
    setSheetOpen(true);
  }

  async function savePlan() {
    const name = plan.name.trim();
    const budget = Number(plan.budget);
    if (!name || !(budget > 0)) {
      setErr(tr.needNameBudget);
      return;
    }
    const date = toIsoDate(plan.date);
    if (!date) {
      setErr(tr.badDate);
      return;
    }
    setSavingPlan(true);
    const paid = Number(plan.paid) || 0;
    const ok = editing ? await run(() => api.updateEvent(editing.id, { name, date, budget })) : await run(() => api.addEvent({ name, date, budget, paid }));
    setSavingPlan(false);
    if (!ok) return;
    setSheetOpen(false);
    setEditing(null);
    load();
    void refresh();
  }

  function cancelPlan() {
    if (!editing) return;
    const name = editing.name;
    Alert.alert(tr.cancelPlanTitle, tr.cancelPlanBody(name), [
      { text: tr.keepPlan, style: "cancel" },
      {
        text: tr.cancelPlan,
        style: "destructive",
        onPress: () => {
          void run(() => api.updateEvent(editing.id, { status: "cancelled" })).then((ok) => {
            if (!ok) return;
            setSheetOpen(false);
            setEditing(null);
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

  function deletePersonRow(p: Person) {
    Alert.alert(tr.deleteItemTitle, tr.deleteItemBody(p.name), [
      { text: tr.cancelBtn, style: "cancel" },
      {
        text: tr.deleteBtn,
        style: "destructive",
        onPress: () => {
          void run(() => api.deletePerson(p.id)).then((ok) => {
            if (!ok) return;
            load();
            void refresh();
          });
        },
      },
    ]);
  }

  // Semester card: the period covering today, or the next one starting later.
  const current = useMemo(() => {
    const sorted = [...periods].sort((a, b) => a.start_date.localeCompare(b.start_date));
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

  const tileBg = { plan: C.butter, birthday: C.peach, holiday: C.leaf };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.page }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        <View style={{ paddingHorizontal: 20 }}>
          <PageHeader title={tr.planner} subtitle={tr.plannerSub} image={require("../../../assets/cukup/planner-calendar.webp")} />
        </View>
        <View style={{ paddingHorizontal: 20, gap: 14 }}>
          {err && <Text style={{ color: C.risk, fontSize: 13 }}>{err}</Text>}

          <SegTabs
            tabs={[
              { key: "upcoming" as Tab, label: tr.tabUpcoming },
              { key: "calendar" as Tab, label: tr.tabCalendar },
              { key: "people" as Tab, label: tr.tabPeople },
            ]}
            value={tab}
            onChange={setTab}
          />

          {tab === "upcoming" && (
            <View style={{ gap: 14 }}>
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
                  <Text style={{ fontSize: 13, color: C.inkSoft, lineHeight: 18 }}>{tr.noSemester}</Text>
                )}
              </View>

              <View style={{ gap: 8 }}>
                <Label>{tr.comingUp}</Label>
                {upcoming.length === 0 && <Text style={{ fontSize: 13, color: C.inkSoft, lineHeight: 18 }}>{tr.noUpcoming}</Text>}
                {upcoming.map((r, i) => (
                  <Pressable
                    key={`${r.kind}-${r.name}-${r.date}-${i}`}
                    onPress={r.kind === "plan" && r.id ? () => { const e = events.find((ev) => ev.id === r.id); if (e) openEditPlan(e); } : undefined}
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

              <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
                <Pressable
                  onPress={openAddPlan}
                  style={({ pressed }) => ({ flex: 1, height: 52, borderRadius: 26, backgroundColor: C.night, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 })}
                >
                  <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>{tr.addPlanManual}</Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push("/milo")}
                  style={({ pressed }) => ({ flex: 1, height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: C.night, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 })}
                >
                  <Text style={{ color: C.night, fontWeight: "700", fontSize: 15 }}>{tr.askBuddy}</Text>
                </Pressable>
              </View>
            </View>
          )}

          {tab === "calendar" && (
            <>
              <Card style={{ borderRadius: 20 }}>
                <Label>{tr.calTitle}</Label>
                {periods.map((p) => (
                  <View key={p.id ?? p.start_date} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={{ color: C.ink, fontSize: 15, flex: 1 }}>
                      {p.kind === "break" ? "🌴" : p.kind === "exam" ? "📝" : p.kind === "holiday" ? "🏖" : "📚"} {p.label ?? p.kind}: {fmtDay(p.start_date)} – {fmtDay(p.end_date)}
                    </Text>
                    {p.id && (
                      <Pressable
                        onPress={() => deleteCalendarPeriod(p.id!, p.label, p.kind)}
                        hitSlop={10}
                        accessibilityLabel={`${tr.deleteBtn} ${p.label ?? p.kind}`}
                        style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" }}
                      >
                        <Text style={{ fontSize: 16, color: C.inkSoft, fontWeight: "700" }}>✕</Text>
                      </Pressable>
                    )}
                  </View>
                ))}
                <TextInput style={{ ...{ minHeight: 80 }, ...{ backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, fontSize: 16, color: C.ink } }} multiline placeholder="Paste your university's academic calendar here" value={calText} onChangeText={setCalText} />
                <Button title={tr.readForMe} variant="ghost" onPress={() => void run(() => api.parseCalendar({ text: calText })).then((r) => r && setParsed(r.periods))} disabled={calText.length < 20} />
                {parsed && (
                  <View style={{ gap: 4 }}>
                    {parsed.map((p, i) => <Text key={i} style={{ color: C.ink }}>{p.kind}: {p.start_date} – {p.end_date} {p.label ?? ""}</Text>)}
                    <Button title={`Save ${parsed.length} periods`} onPress={saveParsed} disabled={parsed.length === 0} />
                  </View>
                )}
                <Button
                  title={tr.readPhoto}
                  variant="ghost"
                  onPress={() =>
                    void run(async () => {
                      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], base64: true, quality: 0.6 });
                      const a = r.canceled ? null : r.assets[0];
                      if (!a?.base64) return null;
                      return api.parseCalendar({ image: `data:${a.mimeType ?? "image/jpeg"};base64,${a.base64}` });
                    }).then((r) => r && setParsed(r.periods))
                  }
                />
              </Card>

              <Card style={{ borderRadius: 20 }}>
                <Label>{tr.holidaysTitle}</Label>
                {holidays.slice(0, 8).map((h) => <Text key={h.date + h.name} style={{ color: C.ink, fontSize: 15 }}>{fmtDay(h.date)}  {h.name}</Text>)}
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TextInput style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, fontSize: 16, color: C.ink, flex: 1 }} placeholder="YYYY-MM-DD" value={hol.date} onChangeText={(v) => setHol({ ...hol, date: v })} />
                  <TextInput style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, fontSize: 16, color: C.ink, flex: 1 }} placeholder="Name" value={hol.name} onChangeText={(v) => setHol({ ...hol, name: v })} />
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

          {tab === "people" && (
            <Card style={{ borderRadius: 20 }}>
              <Label>{tr.bdaysTitle}</Label>
              {people.map((p) => (
                <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ color: C.ink, fontSize: 15, flex: 1 }}>{fmtDay(p.next)}  🎂 {p.name} · {rm(p.budget)}</Text>
                  <Pressable
                    onPress={() => deletePersonRow(p)}
                    hitSlop={10}
                    accessibilityLabel={`${tr.deleteBtn} ${p.name}`}
                    style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" }}
                  >
                    <Text style={{ fontSize: 16, color: C.inkSoft, fontWeight: "700" }}>✕</Text>
                  </Pressable>
                </View>
              ))}
              <TextInput style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, fontSize: 16, color: C.ink }} placeholder="Name (e.g. Mum)" value={bday.name} onChangeText={(v) => setBday({ ...bday, name: v })} />
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, fontSize: 16, color: C.ink, flex: 1 }} placeholder="MM-DD" value={bday.date} onChangeText={(v) => setBday({ ...bday, date: v })} />
                <TextInput style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, fontSize: 16, color: C.ink, flex: 1 }} placeholder="Budget RM" keyboardType="decimal-pad" value={bday.budget} onChangeText={(v) => setBday({ ...bday, budget: v })} />
              </View>
              <Button title={tr.addBday} variant="ghost" onPress={addBirthday} disabled={!bday.name || !/^(0?[1-9]|1[0-2])-(0?[1-9]|[12]\d|3[01])$/.test(bday.date)} />
            </Card>
          )}
        </View>
      </ScrollView>

      <Modal transparent animationType="slide" visible={sheetOpen} onRequestClose={() => setSheetOpen(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
          <Pressable style={{ flex: 1 }} onPress={() => setSheetOpen(false)} accessibilityLabel={tr.cancelBtn} />
          <View style={{ backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 17, fontWeight: "800", color: C.ink }}>{editing ? tr.editPlan : tr.addPlanManual}</Text>
              <Pressable
                onPress={() => setSheetOpen(false)}
                accessibilityLabel={tr.cancelBtn}
                hitSlop={10}
                style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: C.page }}
              >
                <Text style={{ fontSize: 16, color: C.inkSoft, fontWeight: "700" }}>✕</Text>
              </Pressable>
            </View>
            <TextInput
              style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, fontSize: 16, color: C.ink }}
              placeholder={tr.planName}
              value={plan.name}
              onChangeText={(v) => setPlan({ ...plan, name: v })}
            />
            <View style={{ gap: 4 }}>
              <TextInput
                style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, fontSize: 16, color: C.ink }}
                placeholder={tr.planDate}
                value={plan.date}
                onChangeText={(v) => setPlan({ ...plan, date: v })}
              />
              <Text style={{ fontSize: 12, color: C.inkSoft }}>{tr.planDateHint}</Text>
            </View>
            <TextInput
              style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, fontSize: 16, color: C.ink }}
              placeholder={tr.planBudget}
              keyboardType="decimal-pad"
              value={plan.budget}
              onChangeText={(v) => setPlan({ ...plan, budget: v })}
            />
            <TextInput
              style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, fontSize: 16, color: C.ink }}
              placeholder={tr.planPaid}
              keyboardType="decimal-pad"
              value={plan.paid}
              onChangeText={(v) => setPlan({ ...plan, paid: v })}
            />
            <Button title={tr.savePlan} onPress={() => void savePlan()} disabled={savingPlan} />
            {editing && (
              <Pressable onPress={cancelPlan} hitSlop={10} style={{ alignItems: "center", paddingVertical: 6 }}>
                <Text style={{ color: C.risk, fontWeight: "700", fontSize: 14 }}>{tr.cancelPlan}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
