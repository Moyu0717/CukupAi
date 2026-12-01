import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LifelineChart } from "@/components/LifelineChart";
import { Body, Card, ErrorNote, H1, Label, Loading, Pill, ProgressBar } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useT } from "@/lib/i18n";
import { C, fmtDay, rm } from "@/lib/theme";

const TONE = { ok: "sage", tight: "warn", over: "risk" } as const;

export default function Home() {
  const { state, error, refresh } = useSession();
  const tr = useT();
  if (!state) return error ? <SafeAreaView style={{ flex: 1, padding: 20, backgroundColor: C.cream }}><ErrorNote message={error} onRetry={refresh} /></SafeAreaView> : <Loading label="Reading your lifeline…" />;
  const t = state.today_budget;
  const l = state.lifeline;
  const tone = TONE[t.status];
  const label = t.status === "ok" ? tr.onTrack : t.status === "tight" ? tr.tight : tr.overToday;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.cream }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} />}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <H1>{tr.hi}, {state.profile.display_name?.split(" ")[0] ?? "there"}</H1>
          <Pressable onPress={() => router.push("/settings")}><Text style={{ fontSize: 22, color: C.inkSoft }}>⚙</Text></Pressable>
        </View>
        <Image source={require("../../../assets/cukup/home-balcony.webp")} style={{ height: 150, borderRadius: 20 }} contentFit="cover" />

        <Card>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Label>{tr.leftToday}</Label>
            <Pill tone={tone}>{label}</Pill>
          </View>
          <Text style={{ fontSize: 40, fontWeight: "800", color: t.status === "over" ? C.risk : C.ink }}>{rm(t.left)}</Text>
          <ProgressBar value={t.allowance ? t.spent / t.allowance : 1} tone={tone} />
          <Body soft>{tr.spentOf(rm(t.spent), rm(t.allowance))} · {tr.dayType[t.day_type]} · {tr.daysTo(t.days_to_income, t.horizon_estimated)}</Body>
        </Card>

        <Card>
          <Label>{tr.lifeline}</Label>
          <LifelineChart days={l.days} reserve={state.profile.emergency_reserve} />
          <Body>{tr.safeExtra}: <Text style={{ fontWeight: "700" }}>{rm(l.safe_to_spend)}</Text></Body>
          {l.shortfall_date ? <Pill tone="risk">{tr.shortFrom(fmtDay(l.shortfall_date))}</Pill> : l.risk_date ? <Pill tone="warn">{tr.belowReserve(fmtDay(l.risk_date))}</Pill> : <Pill>{tr.noShortfall}</Pill>}
        </Card>

        {(state.events.length > 0 || state.birthdays.length > 0 || state.holidays.length > 0) && (
          <Card>
            <Label>{tr.comingUp}</Label>
            {[...state.events.map((e) => ({ d: e.date, t: `${e.name} · ${rm(e.budget - e.paid)}` })),
              ...state.birthdays.map((b) => ({ d: b.date, t: `🎂 ${b.name} · ${rm(b.budget)}` })),
              ...state.holidays.map((h) => ({ d: h.date, t: `🏖 ${h.name}` }))]
              .sort((a, b) => a.d.localeCompare(b.d))
              .map((x, i) => <Body key={i}>{fmtDay(x.d)}  {x.t}</Body>)}
          </Card>
        )}

        {state.receivables.length > 0 && (
          <Card>
            <Label>{tr.owedToYou}</Label>
            {state.receivables.map((r) => <Body key={r.id}>{r.who} · {rm(r.amount - r.received)}{r.expected_date ? ` · ${fmtDay(r.expected_date)}` : ""}</Body>)}
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
