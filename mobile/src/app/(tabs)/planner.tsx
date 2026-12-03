import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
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
type UpcomingRow = { kind: "plan" | "birthday" | "holiday"; name: string; date: string; budget: number; paid: number };

const dayNum = (d: string) => Number(new Date(`${d}T00:00:00Z`).getUTCDay());
const WD = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const toUTC = (d: string) => new Date(`${d}T00:00:00Z`).getTime();
const daysBetween = (a: string, b: string) => Math.round((toUTC(b) - toUTC(a)) / 86400000);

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
      ...events.map((e) => ({ kind: "plan" as const, name: e.name, date: e.date, budget: e.budget, paid: e.paid })),
      ...people.map((p) => ({ kind: "birthday" as const, name: p.name, date: p.next, budget: p.budget, paid: 0 })),
      ...holidays.map((h) => ({ kind: "holiday" as const, name: h.name, date: h.date, budget: 0, paid: 0 })),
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
                  <View
                    key={`${r.kind}-${r.name}-${r.date}-${i}`}
                    style={{ height: 62, borderRadius: 18, backgroundColor: C.card, ...shadow, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 12 }}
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
                  </View>
                ))}
              </View>

              <Pressable
                onPress={() => router.push("/milo")}
                style={({ pressed }) => ({ height: 52, borderRadius: 26, backgroundColor: C.night, alignItems: "center", justifyContent: "center", marginTop: 6, opacity: pressed ? 0.85 : 1 })}
              >
                <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>{tr.addPlan}</Text>
              </Pressable>
            </View>
          )}

          {tab === "calendar" && (
            <>
              <Card style={{ borderRadius: 20 }}>
                <Label>{tr.calTitle}</Label>
                {periods.map((p) => <Text key={p.id ?? p.start_date} style={{ color: C.ink, fontSize: 15 }}>{p.kind === "break" ? "🌴" : p.kind === "exam" ? "📝" : p.kind === "holiday" ? "🏖" : "📚"} {p.label ?? p.kind}: {fmtDay(p.start_date)} – {fmtDay(p.end_date)}</Text>)}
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
                  disabled={!/^\d{4}-\d{2}-\d{2}$/.test(hol.date)}
                  onPress={() =>
                    void run(async () => {
                      await api.addCalendar([{ kind: "holiday", label: hol.name || "Holiday", start_date: hol.date, end_date: hol.date }]);
                      setHol({ name: "", date: "" });
                      load();
                      void refresh();
                    })
                  }
                />
              </Card>
            </>
          )}

          {tab === "people" && (
            <Card style={{ borderRadius: 20 }}>
              <Label>{tr.bdaysTitle}</Label>
              {people.map((p) => (
                <Pressable key={p.id} onLongPress={() => void run(async () => { await api.deletePerson(p.id); load(); })}>
                  <Text style={{ color: C.ink, fontSize: 15 }}>{fmtDay(p.next)}  🎂 {p.name} · {rm(p.budget)}</Text>
                </Pressable>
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
    </SafeAreaView>
  );
}
