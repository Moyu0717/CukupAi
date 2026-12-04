import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { DateField } from "@/components/DateField";
import { Body, Button, Card, H1, Label, PH, Screen, s } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useT } from "@/lib/i18n";
import { api } from "@/lib/supabase";
import { C } from "@/lib/theme";

const STATES: [string, string][] = [
  ["JHR", "Johor"], ["KDH", "Kedah"], ["KTN", "Kelantan"], ["KUL", "Kuala Lumpur"], ["LBN", "Labuan"], ["MLK", "Melaka"],
  ["NSN", "Negeri Sembilan"], ["PHG", "Pahang"], ["PNG", "Penang"], ["PRK", "Perak"], ["PLS", "Perlis"], ["PJY", "Putrajaya"],
  ["SBH", "Sabah"], ["SWK", "Sarawak"], ["SGR", "Selangor"], ["TRG", "Terengganu"],
];

// Local (not UTC) YYYY-MM-DD for "today".
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function Onboarding() {
  const { setState } = useSession();
  const t = useT();
  const [f, setF] = useState({ name: "", balance: "", daily: "", income: "", incomeDate: null as string | null, incomeMin: "", incomeMax: "", state: "", cadence: "monthly" as "monthly" | "semester" });
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [tried, setTried] = useState(false);
  const missing = tried && (!f.balance.trim() || !f.daily.trim() || !f.state);
  const field = (key: keyof typeof f, label: string, placeholder: string, numeric = true, required = false) => {
    const invalid = missing && required && !String(f[key]).trim();
    return (
      <View style={{ gap: 4 }}>
        <Label>{label}</Label>
        <TextInput
          style={[s.input, invalid && { borderColor: C.risk }]}
          placeholder={placeholder}
          placeholderTextColor={PH}
          keyboardType={numeric ? "decimal-pad" : "default"}
          value={f[key] as string}
          onChangeText={(v) => setF({ ...f, [key]: v })}
        />
      </View>
    );
  };

  async function save() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      if (!f.balance.trim() || !f.daily.trim() || !f.state) {
        setTried(true);
        setErr(t.obFillRequired);
        return;
      }
      setErr(null);
      const min = f.incomeMin.trim() ? Number(f.incomeMin.replace(/[\s,]/g, "")) : null;
      const max = f.incomeMax.trim() ? Number(f.incomeMax.replace(/[\s,]/g, "")) : null;
      if (min !== null && max !== null && min > max) {
        setErr(t.minMaxErr);
        return;
      }
      await api.onboarding({
        display_name: f.name || undefined,
        balance: Number(f.balance.replace(/[\s,]/g, "")),
        daily_essential: Number(f.daily.replace(/[\s,]/g, "")),
        next_income_date: f.incomeDate ?? null,
        next_income: f.income ? Number(f.income.replace(/[\s,]/g, "")) : undefined,
        income_min: min === null ? undefined : min,
        income_max: max === null ? undefined : max,
      });
      try {
        setState(await api.updateProfile({ state_code: f.state, income_cadence: f.cadence }));
      } catch {
        // Onboarding already saved; refresh state best-effort and move on.
        try {
          setState(await api.state());
        } catch {
          // Leave the current state; Home will refetch on focus.
        }
      }
      router.replace("/");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <Screen>
      <H1>{t.obTitle}</H1>
      <Text style={{ fontSize: 12, color: C.inkSoft }}>{t.obRequiredHint}</Text>
      <Body soft>{t.obSubtitle}</Body>
      <Card>
        {field("name", t.obYourName, t.namePh, false)}
        {field("balance", t.balanceNow + " *", t.balancePh, true, true)}
        {field("daily", t.dailyUsual + " *", t.dailyPh, true, true)}
        <View style={{ gap: 4 }}>
          <Label>{t.nextIncomeDate}</Label>
          <DateField value={f.incomeDate} onChange={(iso) => setF({ ...f, incomeDate: iso })} placeholder={t.datePh} minDate={todayISO()} />
        </View>
        {field("income", t.nextIncomeAmount, t.incomePh)}
        <Label>{t.rangeLabel}</Label>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>{field("incomeMin", t.minLabel, t.incomeMinPh)}</View>
          <View style={{ flex: 1 }}>{field("incomeMax", t.maxLabel, t.incomeMaxPh)}</View>
        </View>
        <Label>{t.cadenceLabel}</Label>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {([["monthly", t.incomeMonthly], ["semester", t.incomeSemester]] as const).map(([k, name]) => (
            <Pressable key={k} onPress={() => setF({ ...f, cadence: k })} style={{ flex: 1, padding: 8, borderRadius: 12, alignItems: "center", backgroundColor: f.cadence === k ? C.forest : C.sand }}>
              <Text style={{ color: f.cadence === k ? "#fff" : C.ink, fontSize: 13 }}>{name}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ gap: 4 }}>
          <Label>{t.stateLabel} *</Label>
          <Text style={{ fontSize: 12, color: C.inkSoft }}>{t.stateHint}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {STATES.map(([code, name]) => (
              <Pressable key={code} onPress={() => setF({ ...f, state: code })} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: f.state === code ? C.forest : C.sand }}>
                <Text style={{ color: f.state === code ? "#fff" : C.ink, fontSize: 13 }}>{name}</Text>
              </Pressable>
            ))}
          </View>
          {missing && !f.state && <Text style={{ fontSize: 12, color: C.risk }}>{t.obFillRequired}</Text>}
        </View>
        {err && <Text style={{ color: C.risk }}>{err}</Text>}
        <Button title={saving ? t.savingBtn : t.startBtn} onPress={save} disabled={saving} />
      </Card>
    </Screen>
  );
}
