import { useCallback, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Body, Button, Card, H1, Label, Screen, s } from "@/components/ui";
import type { CalendarPeriod, Holiday, LifeEvent, Person } from "@/lib/cukup-api";
import { useSession } from "@/lib/session";
import { api } from "@/lib/supabase";
import { C, fmtDay, rm } from "@/lib/theme";

// Plans that cost money (events, birthdays) and the days that change spending (semester, holidays).
export default function Planner() {
  const { refresh } = useSession();
  const [events, setEvents] = useState<LifeEvent[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [periods, setPeriods] = useState<CalendarPeriod[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [bday, setBday] = useState({ name: "", date: "", budget: "" });
  const [calText, setCalText] = useState("");
  const [hol, setHol] = useState({ name: "", date: "" });
  const [parsed, setParsed] = useState<CalendarPeriod[] | null>(null);

  const load = useCallback(() => {
    api.events().then((x) => setEvents(x.events.filter((e) => e.status === "planned"))).catch(() => undefined);
    api.people().then((x) => setPeople(x.people)).catch(() => undefined);
    api.calendar().then((x) => setPeriods(x.periods)).catch(() => undefined);
    api.holidays().then((x) => setHolidays(x.holidays)).catch(() => undefined);
  }, []);
  useFocusEffect(load);

  async function addBirthday() {
    await api.addPerson({ name: bday.name, birthday: bday.date, budget: Number(bday.budget) || 0 });
    setBday({ name: "", date: "", budget: "" });
    load();
    void refresh();
  }

  async function saveParsed() {
    if (!parsed) return;
    await api.addCalendar(parsed);
    setParsed(null);
    setCalText("");
    load();
    void refresh();
  }

  return (
    <Screen>
      <H1>Planner</H1>
      <Card>
        <Label>Plans</Label>
        {events.length === 0 && <Body soft>No plans yet. Tell Milo: "Trip to KL on 15 Dec, budget RM150".</Body>}
        {events.map((e) => <Body key={e.id}>{fmtDay(e.date)}  {e.name} · {rm(e.budget)}{e.paid ? ` (paid ${rm(e.paid)})` : ""}</Body>)}
      </Card>

      <Card>
        <Label>Birthdays</Label>
        {people.map((p) => (
          <Pressable key={p.id} onLongPress={() => api.deletePerson(p.id).then(load)}>
            <Body>{fmtDay(p.next)}  🎂 {p.name} · {rm(p.budget)}</Body>
          </Pressable>
        ))}
        <TextInput style={s.input} placeholder="Name (e.g. Mum)" value={bday.name} onChangeText={(v) => setBday({ ...bday, name: v })} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="MM-DD" value={bday.date} onChangeText={(v) => setBday({ ...bday, date: v })} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Budget RM" keyboardType="decimal-pad" value={bday.budget} onChangeText={(v) => setBday({ ...bday, budget: v })} />
        </View>
        <Button title="Add birthday" variant="ghost" onPress={addBirthday} disabled={!bday.name || !/^\d{1,2}-\d{1,2}$/.test(bday.date)} />
      </Card>

      <Card>
        <Label>Academic calendar</Label>
        {periods.map((p) => <Body key={p.id}>{p.kind === "break" ? "🌴" : p.kind === "exam" ? "📝" : p.kind === "holiday" ? "🏖" : "📚"} {p.label ?? p.kind}: {fmtDay(p.start_date)} – {fmtDay(p.end_date)}</Body>)}
        <TextInput style={[s.input, { minHeight: 80 }]} multiline placeholder="Paste your university's academic calendar here" value={calText} onChangeText={setCalText} />
        <Button title="Read it for me" variant="ghost" onPress={() => api.parseCalendar({ text: calText }).then((x) => setParsed(x.periods))} disabled={calText.length < 20} />
        {parsed && (
          <View style={{ gap: 4 }}>
            {parsed.map((p, i) => <Text key={i} style={{ color: C.ink }}>{p.kind}: {p.start_date} – {p.end_date} {p.label ?? ""}</Text>)}
            <Button title={`Save ${parsed.length} periods`} onPress={saveParsed} disabled={parsed.length === 0} />
          </View>
        )}
        <Button
          title="Read a photo or screenshot"
          variant="ghost"
          onPress={async () => {
            const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], base64: true, quality: 0.6 });
            const a = r.canceled ? null : r.assets[0];
            if (!a?.base64) return;
            const x = await api.parseCalendar({ image: `data:${a.mimeType ?? "image/jpeg"};base64,${a.base64}` });
            setParsed(x.periods);
          }}
        />
      </Card>

      <Card>
        <Label>Public holidays (your state)</Label>
        {holidays.slice(0, 8).map((h) => <Body key={h.date + h.name}>{fmtDay(h.date)}  {h.name}</Body>)}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="YYYY-MM-DD" value={hol.date} onChangeText={(v) => setHol({ ...hol, date: v })} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Name" value={hol.name} onChangeText={(v) => setHol({ ...hol, name: v })} />
        </View>
        <Button
          title="Add a holiday (e.g. announced by the state)"
          variant="ghost"
          disabled={!/^\d{4}-\d{2}-\d{2}$/.test(hol.date)}
          onPress={async () => {
            await api.addCalendar([{ kind: "holiday", label: hol.name || "Holiday", start_date: hol.date, end_date: hol.date }]);
            setHol({ name: "", date: "" });
            load();
            void refresh();
          }}
        />
      </Card>
    </Screen>
  );
}
