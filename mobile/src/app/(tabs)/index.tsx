import { FadedImage } from "@/components/FadedImage";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "@/components/Icon";
import { LifelineCard } from "@/components/LifelineCard";
import { Body, ErrorNote, Loading, Pill, ProgressBar } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useT } from "@/lib/i18n";
import { api } from "@/lib/supabase";
import { C, fmtDay, glass, rm, shadow } from "@/lib/theme";

const TONE = { ok: "sage", tight: "warn", over: "risk" } as const;

const STATE_NAMES: Record<string, string> = {
  MLK: "Melaka", SGR: "Selangor", KUL: "Kuala Lumpur", JHR: "Johor", PNG: "Penang",
  PRK: "Perak", NSN: "N. Sembilan", PHG: "Pahang", KDH: "Kedah", KTN: "Kelantan",
  TRG: "Terengganu", PLS: "Perlis", SBH: "Sabah", SWK: "Sarawak", PJY: "Putrajaya", LBN: "Labuan",
};

export default function Home() {
  const { state, error, refresh } = useSession();
  const tr = useT();
  const [pending, setPending] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  useFocusEffect(
    useCallback(() => {
      api.pendingActions().then((r) => setPending(r.actions.length)).catch(() => setPending(0));
    }, [])
  );
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void Promise.resolve(refresh()).finally(() => setRefreshing(false));
  }, [refresh]);
  if (!state) return error ? <SafeAreaView style={{ flex: 1, padding: 20, backgroundColor: C.cream }}><ErrorNote message={error} onRetry={refresh} /></SafeAreaView> : <Loading label={tr.readingLifeline} />;
  const t = state.today_budget;
  const tone = TONE[t.status];
  const label = t.status === "ok" ? tr.onTrack : t.status === "tight" ? tr.tight : tr.overToday;
  const over = Math.max(0, t.spent - t.allowance);
  const firstName = state.profile.display_name?.split(" ")[0] ?? tr.nameFallback;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? tr.goodMorning : hour < 18 ? tr.goodAfternoon : tr.goodEvening;
  const stateName = STATE_NAMES[state.profile.state_code ?? ""] ?? "Malaysia";

  const nextOccurrence = [...state.birthdays.map((b) => ({ name: b.name, date: b.date })),
    ...state.events.filter((e) => e.status === "planned").map((e) => ({ name: e.name, date: e.date }))]
    .sort((a, b) => a.date.localeCompare(b.date))[0];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.page }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 0, paddingBottom: 140 }} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingTop: 8 }}>
          <Pressable
            onPress={() => router.push("/settings")}
            style={{ height: 34, borderRadius: 17, paddingHorizontal: 12, backgroundColor: C.card, justifyContent: "center", ...shadow }}
          >
            <Text style={{ fontSize: 12, fontWeight: "600", color: C.ink }}>{stateName} · {tr.dayType[t.day_type]}</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/settings")} style={{ width: 44, height: 44, justifyContent: "center", alignItems: "center" }}>
            <Icon name="gear" size={22} color={C.inkSoft} />
          </Pressable>
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: 18 }}>
          <Text style={{ fontSize: 32, lineHeight: 37, fontWeight: "800", color: C.ink }}>{greeting},{"\n"}{firstName}</Text>
          {typeof t.days_to_income === "number" && (
            <Text style={{ fontSize: 13, color: C.inkSoft, marginTop: 4 }}>{tr.daysToAllowance(t.days_to_income)}</Text>
          )}
        </View>

        <FadedImage
          source={require("../../../assets/cukup/home-balcony.webp")}
          style={{ width: "94%", aspectRatio: 4 / 3, alignSelf: "center", marginTop: 4 }}
          fade={0.5}
        />

        <View style={{ ...glass, marginHorizontal: 16, marginTop: -86, borderRadius: 24, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 16, gap: 6 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontSize: 10.5, fontWeight: "700", letterSpacing: 1, color: C.inkSoft }}>{tr.todaysBudget.toUpperCase()}</Text>
            <Pill tone={tone}>{label}</Pill>
          </View>
          <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
            <Text style={{ fontSize: 30, fontWeight: "800", color: t.status === "over" ? C.risk : C.ink }}>{over > 0 ? tr.overBy(rm(over)) : rm(t.left)}</Text>
            <Text style={{ fontSize: 12.5, color: C.inkSoft, marginBottom: 3 }}> / {rm(t.allowance)}</Text>
          </View>
          <ProgressBar value={over > 0 ? 1 : t.allowance ? t.left / t.allowance : 0} tone={over > 0 ? "risk" : tone} />
          <Text style={{ fontSize: 11, color: C.inkSoft }}>{tr.spentOf(rm(t.spent), rm(t.allowance))}</Text>
          {over > 0 ? <Text style={{ fontSize: 11, color: C.inkSoft }}>{tr.overHint}</Text> : null}
        </View>

        <Pressable onPress={() => router.push("/what-if")} style={{ marginHorizontal: 16, marginTop: 14 }}>
          <LifelineCard
            days={state.lifeline.days}
            events={[...state.events.filter((e) => e.status === "planned"), ...state.birthdays]}
            incomeDate={state.profile.next_income_date}
            incomeAmount={state.profile.next_income}
          />
        </Pressable>

        <View style={{ marginHorizontal: 16, marginTop: 12, flexDirection: "row", gap: 8 }}>
          <Pressable
            onPress={() => router.push({ pathname: "/what-if", params: { tab: "past" } })}
            style={{ flex: 1, height: 52, borderRadius: 16, paddingHorizontal: 10, backgroundColor: C.butter, flexDirection: "row", alignItems: "center", gap: 8 }}
          >
            <Text style={{ fontSize: 12.5, fontWeight: "700", color: C.ink }}>{tr.rewind}</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push({ pathname: "/records", params: { tab: "confirm" } })}
            style={{ flex: 1, height: 52, borderRadius: 16, paddingHorizontal: 10, backgroundColor: C.peach, flexDirection: "row", alignItems: "center", gap: 8 }}
          >
            {pending > 0 && (
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.amber, justifyContent: "center", alignItems: "center" }}>
                <Text style={{ fontSize: 11, fontWeight: "700", color: "#fff" }}>{pending}</Text>
              </View>
            )}
            <Text style={{ fontSize: 12.5, fontWeight: "700", color: C.ink }}>{tr.toConfirm}</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/planner")}
            style={{ flex: 1, height: 52, borderRadius: 16, paddingHorizontal: 10, backgroundColor: C.leaf, flexDirection: "row", alignItems: "center", gap: 8 }}
          >
            <Text style={{ fontSize: 12.5, fontWeight: "700", color: C.ink }} numberOfLines={1}>
              {nextOccurrence ? `${nextOccurrence.name.split(" ")[0]} · ${fmtDay(nextOccurrence.date)}` : tr.planner}
            </Text>
          </Pressable>
        </View>

        {state.receivables.length > 0 && (
          <View style={{ backgroundColor: C.leaf, borderRadius: 18, marginHorizontal: 16, marginTop: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
            <Text style={{ fontSize: 12.5, fontWeight: "700", color: C.ink, marginBottom: 4 }}>{tr.owedToYou}</Text>
            {state.receivables.map((r) => (
              <Body key={r.id}>{r.who} · {rm(r.amount - r.received)}{r.expected_date ? ` · ${fmtDay(r.expected_date)}` : ""}</Body>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
