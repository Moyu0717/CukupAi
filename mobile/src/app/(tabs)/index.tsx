import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LifelineChart } from "@/components/LifelineChart";
import { Body, Card, ErrorNote, H1, Label, Loading, Pill, ProgressBar } from "@/components/ui";
import { useSession } from "@/lib/session";
import { C, fmtDay, rm } from "@/lib/theme";

const STATUS = { ok: ["sage", "On track"], tight: ["warn", "Tight"], over: ["risk", "Over today"] } as const;
const DAY = { class_weekday: "Class day", class_weekend: "Weekend", break: "Sem break", holiday: "Public holiday" } as const;

export default function Home() {
  const { state, error, refresh } = useSession();
  if (!state) return error ? <SafeAreaView style={{ flex: 1, padding: 20, backgroundColor: C.cream }}><ErrorNote message={error} onRetry={refresh} /></SafeAreaView> : <Loading label="Reading your lifeline…" />;
  const t = state.today_budget;
  const l = state.lifeline;
  const [tone, label] = STATUS[t.status];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.cream }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} />}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <H1>Hi, {state.profile.display_name?.split(" ")[0] ?? "there"}</H1>
          <Pressable onPress={() => router.push("/settings")}><Text style={{ fontSize: 22, color: C.inkSoft }}>⚙</Text></Pressable>
        </View>
        <Image source={require("../../../assets/cukup/home-balcony.webp")} style={{ height: 150, borderRadius: 20 }} contentFit="cover" />

        <Card>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Label>Left for today</Label>
            <Pill tone={tone}>{label}</Pill>
          </View>
          <Text style={{ fontSize: 40, fontWeight: "800", color: t.status === "over" ? C.risk : C.ink }}>{rm(t.left)}</Text>
          <ProgressBar value={t.allowance ? t.spent / t.allowance : 1} tone={tone} />
          <Body soft>Spent {rm(t.spent)} of {rm(t.allowance)} · {DAY[t.day_type]} · {t.days_to_income} days to {t.horizon_estimated ? "period end" : "allowance"}</Body>
        </Card>

        <Card>
          <Label>Lifeline</Label>
          <LifelineChart days={l.days} reserve={state.profile.emergency_reserve} />
          <Body>Safe to spend extra: <Text style={{ fontWeight: "700" }}>{rm(l.safe_to_spend)}</Text></Body>
          {l.shortfall_date ? <Pill tone="risk">Short of money from {fmtDay(l.shortfall_date)}</Pill> : l.risk_date ? <Pill tone="warn">Below reserve from {fmtDay(l.risk_date)}</Pill> : <Pill>No shortfall before next income</Pill>}
        </Card>

        {(state.events.length > 0 || state.birthdays.length > 0 || state.holidays.length > 0) && (
          <Card>
            <Label>Coming up</Label>
            {[...state.events.map((e) => ({ d: e.date, t: `${e.name} · ${rm(e.budget - e.paid)}` })),
              ...state.birthdays.map((b) => ({ d: b.date, t: `🎂 ${b.name} · ${rm(b.budget)}` })),
              ...state.holidays.map((h) => ({ d: h.date, t: `🏖 ${h.name}` }))]
              .sort((a, b) => a.d.localeCompare(b.d))
              .map((x, i) => <Body key={i}>{fmtDay(x.d)}  {x.t}</Body>)}
          </Card>
        )}

        {state.receivables.length > 0 && (
          <Card>
            <Label>Owed to you</Label>
            {state.receivables.map((r) => <Body key={r.id}>{r.who} · {rm(r.amount - r.received)}{r.expected_date ? ` · ${fmtDay(r.expected_date)}` : ""}</Body>)}
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
