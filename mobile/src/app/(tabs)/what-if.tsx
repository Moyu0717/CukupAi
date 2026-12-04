import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "@/components/Icon";
import { LifelineChart } from "@/components/LifelineChart";
import { PageHeader } from "@/components/PageHeader";
import { SegTabs } from "@/components/SegTabs";
import { PH } from "@/components/ui";
import type { Rewind, Transaction, WhatIf } from "@/lib/cukup-api";
import { useSession } from "@/lib/session";
import { useT } from "@/lib/i18n";
import { api } from "@/lib/supabase";
import { C, fmtDay, glass } from "@/lib/theme";

const money = (v: number) => (v < 0 ? "−RM" : "RM") + Math.abs(v).toFixed(2);

// Two modes on one screen: "What if I buy…" (future) and "Time rewind" (past purchases).
export default function WhatIfScreen() {
  const tr = useT();
  const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();
  const [mode, setMode] = useState<"future" | "past">("future");
  useEffect(() => {
    if (tabParam === "buy") setMode("future");
    else if (tabParam === "past") setMode("past");
  }, [tabParam]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.page }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ paddingHorizontal: 20 }}>
          <PageHeader title={tr.whatIf} subtitle={tr.wiSub} image={require("../../../assets/cukup/whatif-paths.webp")} />
        </View>
        <View style={{ paddingHorizontal: 20, gap: 14 }}>
          <SegTabs
            tabs={[
              { key: "future" as const, label: tr.wiTabBuy },
              { key: "past" as const, label: tr.wiTabPast },
            ]}
            value={mode}
            onChange={setMode}
          />
          {mode === "future" ? <Future /> : <Past />}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Future() {
  const tr = useT();
  const { state } = useSession();
  const [extra, setExtra] = useState("100");
  const [onTime, setOnTime] = useState(false);
  const [r, setR] = useState<WhatIf | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // a slow older request must not overwrite the result of a newer one
  const reqId = useRef(0);
  const [focusKey, setFocusKey] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setFocusKey((k) => k + 1);
    }, []),
  );
  useEffect(() => {
    const n = Number(extra.replace(/[\s,]/g, ""));
    if (!(n >= 0)) return;
    const id = ++reqId.current;
    const t = setTimeout(() => {
      api
        .whatIf({ extra: n, onTime })
        .then((res) => {
          if (reqId.current === id) {
            setR(res);
            setLoadFailed(false);
          }
        })
        .catch(() => {
          if (reqId.current === id) {
            setR(null);
            setLoadFailed(true);
          }
        });
    }, 400);
    return () => clearTimeout(t);
  }, [extra, onTime, focusKey]);

  const payday = r ? fmtDay(r.baseline.days[r.baseline.days.length - 1].date) : "";
  const buyBalance = r?.simulated.min_balance ?? 0;
  const hasReceivables = (state?.receivables.length ?? 0) > 0;

  return (
    <>
      <View style={[glass, { borderRadius: 22, padding: 14, gap: 10 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: C.butter, alignItems: "center", justifyContent: "center" }}>
            <Icon name="bag" size={18} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, color: C.inkSoft }}>{tr.wiAsk}</Text>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text style={{ fontSize: 16, fontWeight: "700", color: C.ink, marginRight: 6 }}>RM</Text>
              <TextInput
                style={{ fontSize: 26, fontWeight: "800", color: C.ink, flex: 1, paddingVertical: 2 }}
                keyboardType="decimal-pad"
                placeholderTextColor={PH}
                value={extra}
                onChangeText={setExtra}
              />
            </View>
          </View>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {[10, 20, 50, 100].map((v) => {
            const selected = Number(extra.replace(/[\s,]/g, "")) === v;
            return (
              <Pressable
                key={v}
                onPress={() => setExtra(String(v))}
                style={{ height: 32, borderRadius: 16, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", backgroundColor: selected ? C.night : C.card }}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: selected ? "#fff" : C.ink }}>RM{v}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {hasReceivables && (
        <Pressable onPress={() => setOnTime(!onTime)} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Icon name={onTime ? "boxChecked" : "box"} size={16} color={C.forestDeep} />
          <Text style={{ fontSize: 13, color: C.ink, flex: 1 }}>{tr.wiFriends}</Text>
        </Pressable>
      )}

      {loadFailed && !r && (
        <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 14, gap: 10, alignItems: "center" }}>
          <Text style={{ fontSize: 13, color: C.inkSoft, textAlign: "center" }}>{tr.loadFailed}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr.tryAgain}
            onPress={() => setFocusKey((k) => k + 1)}
            style={{ borderRadius: 999, backgroundColor: C.forest, paddingHorizontal: 18, paddingVertical: 8 }}
          >
            <Text style={{ fontSize: 13, fontWeight: "700", color: "#fff" }}>{tr.tryAgain}</Text>
          </Pressable>
        </View>
      )}

      {r && (
        <>
          {r.baseline.shortfall_date && (
            <Text style={{ fontSize: 12, color: C.warn }}>{tr.wiAlreadyShort}</Text>
          )}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1, borderRadius: 18, padding: 12, gap: 4, backgroundColor: r.baseline.min_balance < 0 ? C.riskBg : C.leaf }}>
              <Text style={{ fontSize: 11.5, fontWeight: "700", color: C.forestDeep }}>{tr.wiSkip}</Text>
              <Text style={{ fontSize: 22, fontWeight: "800", color: r.baseline.min_balance < 0 ? C.risk : C.ink }}>{money(r.baseline.min_balance)}</Text>
              <Text style={{ fontSize: 11, color: C.inkSoft }}>{tr.wiLowest(payday)}</Text>
            </View>
            <View style={{ flex: 1, borderRadius: 18, padding: 12, gap: 4, backgroundColor: buyBalance < 0 ? C.riskBg : C.butter }}>
              <Text style={{ fontSize: 11.5, fontWeight: "700", color: C.forestDeep }}>{tr.wiBuy}</Text>
              <Text style={{ fontSize: 22, fontWeight: "800", color: buyBalance < 0 ? C.risk : C.ink }}>{money(buyBalance)}</Text>
              <Text style={{ fontSize: 11, color: C.inkSoft }}>{tr.wiLowest(payday)}</Text>
            </View>
          </View>

          {r.simulated.shortfall_date ? (
            <View style={{ gap: 2 }}>
              <Text style={{ fontSize: 15, fontWeight: "800", color: C.risk }}>{tr.wiShort(fmtDay(r.simulated.shortfall_date))}</Text>
              <Text style={{ fontSize: 13, color: C.inkSoft }}>{tr.wiShortBody(money(Math.abs(r.simulated.min_balance)), payday)}</Text>
            </View>
          ) : (
            <View style={{ gap: 2 }}>
              <Text style={{ fontSize: 15, fontWeight: "800", color: C.forestDeep }}>{tr.wiOk}</Text>
              <Text style={{ fontSize: 13, color: C.inkSoft }}>{tr.wiOkBody(money(r.simulated.min_balance), payday)}</Text>
            </View>
          )}

          <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 12, gap: 8 }}>
            <LifelineChart days={r.baseline.days} compare={r.simulated.days} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              <LegendBar color={C.forest} label={tr.wiSkip} />
              <LegendBar color={C.warn} label={tr.wiBuy} />
              <LegendBar color={C.risk} label={tr.wiLegendZero} />
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 10.5, color: C.inkSoft }}>{tr.wiToday}</Text>
              <Text style={{ fontSize: 10.5, color: C.inkSoft }}>{payday}</Text>
            </View>
          </View>
        </>
      )}

      <Text style={{ fontSize: 11.5, color: C.inkSoft }}>ⓘ {tr.wiSimOnly}</Text>
    </>
  );
}

function LegendBar({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      <View style={{ width: 14, height: 3, borderRadius: 2, backgroundColor: color }} />
      <Text style={{ fontSize: 11, color: C.inkSoft }}>{label}</Text>
    </View>
  );
}

function Past() {
  const tr = useT();
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [r, setR] = useState<Rewind | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      setR(null);
      api.transactions(30).then((x) => setTxs(x.transactions.filter((t) => t.type === "expense"))).catch(() => undefined);
    }, []),
  );
  return (
    <>
      <Text style={{ fontSize: 13, color: C.inkSoft }}>{tr.wiRewindIntro}</Text>

      {r && (
        <View style={{ backgroundColor: C.butter, borderRadius: 20, padding: 14, gap: 6 }}>
          <Text style={{ fontSize: 18, fontWeight: "800", color: C.ink }}>{tr.wiRewindHeadline(money(r.amount))}</Text>
          <Text style={{ fontSize: 13, color: C.ink }}>{tr.wiRewindSafe(money(r.actual.safe_to_spend), money(r.rewound.safe_to_spend))}</Text>
          {r.extra_days_covered > 0 && <Text style={{ fontSize: 13, color: C.inkSoft }}>{tr.wiRewindDays(r.extra_days_covered)}</Text>}
        </View>
      )}

      <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 12, gap: 4 }}>
        <Text style={{ fontSize: 12, color: C.inkSoft, fontWeight: "600" }}>{tr.wiPickPast}</Text>
        {err && <Text style={{ fontSize: 13, color: C.risk }}>{err}</Text>}
        {txs.length === 0 && <Text style={{ fontSize: 13, color: C.inkSoft }}>{tr.wiNoExpenses}</Text>}
        {txs.map((t) => (
          <Pressable
            key={t.id}
            onPress={() => {
              setPicked(t.id);
              api
                .rewind({ transaction_id: t.id })
                .then(setR)
                .catch((e) => setErr((e as Error).message || "Could not rewind. Try again."));
            }}
            style={{ minHeight: 48, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line, flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: picked === t.id ? C.sageSoft : "transparent" }}
          >
            <Text style={{ fontSize: 13.5, color: C.ink, flex: 1 }} numberOfLines={1}>{fmtDay(t.occurred_on)}  {t.note ?? t.category}</Text>
            <Text style={{ fontSize: 13.5, fontWeight: "700", color: C.risk }}>{money(-t.amount)}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={{ fontSize: 11.5, color: C.inkSoft }}>ⓘ {tr.wiSimOnly}</Text>
    </>
  );
}
