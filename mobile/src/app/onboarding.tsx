import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Body, Button, Card, H1, Label, Screen, s } from "@/components/ui";
import { useSession } from "@/lib/session";
import { api } from "@/lib/supabase";
import { C } from "@/lib/theme";

const STATES: [string, string][] = [
  ["JHR", "Johor"], ["KDH", "Kedah"], ["KTN", "Kelantan"], ["KUL", "Kuala Lumpur"], ["LBN", "Labuan"], ["MLK", "Melaka"],
  ["NSN", "Negeri Sembilan"], ["PHG", "Pahang"], ["PNG", "Penang"], ["PRK", "Perak"], ["PLS", "Perlis"], ["PJY", "Putrajaya"],
  ["SBH", "Sabah"], ["SWK", "Sarawak"], ["SGR", "Selangor"], ["TRG", "Terengganu"],
];

export default function Onboarding() {
  const { setState } = useSession();
  const [f, setF] = useState({ name: "", balance: "", daily: "", income: "", incomeDate: "", incomeMin: "", incomeMax: "", state: "MLK", cadence: "monthly" as "monthly" | "semester" });
  const [err, setErr] = useState<string | null>(null);
  const field = (key: keyof typeof f, label: string, placeholder: string, numeric = true) => (
    <View style={{ gap: 4 }}>
      <Label>{label}</Label>
      <TextInput style={s.input} placeholder={placeholder} keyboardType={numeric ? "decimal-pad" : "default"} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} />
    </View>
  );

  async function save() {
    try {
      setErr(null);
      const min = f.incomeMin.trim() ? Number(f.incomeMin) : null;
      const max = f.incomeMax.trim() ? Number(f.incomeMax) : null;
      if (min !== null && max !== null && min > max) {
        setErr("Min can't be more than max.");
        return;
      }
      await api.onboarding({
        display_name: f.name || undefined,
        balance: Number(f.balance),
        daily_essential: Number(f.daily),
        next_income_date: f.incomeDate.trim() || null,
        next_income: f.income ? Number(f.income) : undefined,
        income_min: min === null ? undefined : min,
        income_max: max === null ? undefined : max,
      });
      setState(await api.updateProfile({ state_code: f.state, income_cadence: f.cadence }));
      router.replace("/");
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <Screen>
      <H1>Set up your lifeline</H1>
      <Body soft>Four numbers. You can change them later.</Body>
      <Card>
        {field("name", "Your name", "Ali", false)}
        {field("balance", "Money you have now (RM)", "450")}
        {field("daily", "Usual spending per day (RM)", "25")}
        {field("incomeDate", "Next allowance / PTPTN date", "YYYY-MM-DD", false)}
        <Text style={{ fontSize: 12, color: C.inkSoft }}>e.g. 2027-01-01 or 1/1/2027. Leave empty if you're not sure.</Text>
        {field("income", "How much (RM, optional)", "500")}
        <Label>Not sure? Give a range (optional)</Label>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>{field("incomeMin", "Min (RM)", "400")}</View>
          <View style={{ flex: 1 }}>{field("incomeMax", "Max (RM)", "600")}</View>
        </View>
        <Label>How does your money come?</Label>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {([["monthly", "Monthly (parents / JPA)"], ["semester", "Per semester (PTPTN)"]] as const).map(([k, name]) => (
            <Pressable key={k} onPress={() => setF({ ...f, cadence: k })} style={{ flex: 1, padding: 8, borderRadius: 12, alignItems: "center", backgroundColor: f.cadence === k ? C.forest : C.sand }}>
              <Text style={{ color: f.cadence === k ? "#fff" : C.ink, fontSize: 13 }}>{name}</Text>
            </Pressable>
          ))}
        </View>
        <Label>State (for public holidays)</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {STATES.map(([code, name]) => (
            <Pressable key={code} onPress={() => setF({ ...f, state: code })} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: f.state === code ? C.forest : C.sand }}>
              <Text style={{ color: f.state === code ? "#fff" : C.ink, fontSize: 13 }}>{name}</Text>
            </Pressable>
          ))}
        </View>
        {err && <Text style={{ color: C.risk }}>{err}</Text>}
        <Button title="Start" onPress={save} disabled={!f.balance.trim() || !f.daily.trim()} />
      </Card>
    </Screen>
  );
}
