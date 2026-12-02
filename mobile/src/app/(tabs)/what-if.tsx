import { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { LifelineChart } from "@/components/LifelineChart";
import { Body, Card, H1, Label, Pill, Screen, s } from "@/components/ui";
import type { Rewind, Transaction, WhatIf } from "@/lib/cukup-api";
import { api } from "@/lib/supabase";
import { C, fmtDay, rm } from "@/lib/theme";

// Two modes on one screen: "What if I buy…" (future) and "Time rewind" (past purchases).
export default function WhatIfScreen() {
  const [mode, setMode] = useState<"future" | "past">("future");
  return (
    <Screen>
      <H1>{mode === "future" ? "What if…" : "Time rewind"}</H1>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {(["future", "past"] as const).map((m) => (
          <Pressable key={m} onPress={() => setMode(m)} style={{ flex: 1, padding: 10, borderRadius: 12, alignItems: "center", backgroundColor: mode === m ? C.forest : C.sand }}>
            <Text style={{ color: mode === m ? "#fff" : C.ink, fontWeight: "600" }}>{m === "future" ? "If I buy" : "If I hadn't bought"}</Text>
          </Pressable>
        ))}
      </View>
      {mode === "future" ? <Future /> : <Past />}
    </Screen>
  );
}

function Future() {
  const [extra, setExtra] = useState("100");
  const [onTime, setOnTime] = useState(false);
  const [r, setR] = useState<WhatIf | null>(null);
  // a slow older request must not overwrite the result of a newer one
  const reqId = useRef(0);
  useEffect(() => {
    const n = Number(extra);
    if (!(n >= 0)) return;
    const id = ++reqId.current;
    const t = setTimeout(() => {
      api
        .whatIf({ extra: n, onTime })
        .then((res) => {
          if (reqId.current === id) setR(res);
        })
        .catch(() => {
          if (reqId.current === id) setR(null);
        });
    }, 400);
    return () => clearTimeout(t);
  }, [extra, onTime]);
  return (
    <Card>
      <Label>Extra purchase (RM)</Label>
      <TextInput style={s.input} keyboardType="decimal-pad" value={extra} onChangeText={setExtra} />
      <Pressable onPress={() => setOnTime(!onTime)}><Body>{onTime ? "☑" : "☐"} Friends pay me back on time</Body></Pressable>
      {r && (
        <>
          <LifelineChart days={r.baseline.days} compare={r.simulated.days} />
          <Body>Now: {rm(r.baseline.end_balance)} left on payday · After: {rm(r.simulated.end_balance)}</Body>
          {r.simulated.shortfall_date ? <Pill tone="risk">Short from {fmtDay(r.simulated.shortfall_date)}</Pill> : <Pill>Still OK</Pill>}
        </>
      )}
    </Card>
  );
}

function Past() {
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [r, setR] = useState<Rewind | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api.transactions(30).then((x) => setTxs(x.transactions.filter((t) => t.type === "expense"))).catch(() => undefined);
  }, []);
  return (
    <>
      {r && (
        <Card>
          <Label>Without {r.count === 1 ? "that purchase" : `${r.count} purchases`}</Label>
          <Text style={{ fontSize: 28, fontWeight: "800", color: C.forest }}>+{rm(r.amount)}</Text>
          <Body>Safe to spend: {rm(r.actual.safe_to_spend)} → {rm(r.rewound.safe_to_spend)}</Body>
          <Body>Today's budget: {rm(r.actual.allowance_today)} → {rm(r.rewound.allowance_today)}</Body>
          <Body>That's {r.extra_days_covered} more days of normal spending.</Body>
          {r.actual.shortfall_date && <Body>Shortfall: {fmtDay(r.actual.shortfall_date)} → {r.rewound.shortfall_date ? fmtDay(r.rewound.shortfall_date) : "none"}</Body>}
        </Card>
      )}
      <Card>
        <Label>Tap a past purchase</Label>
        {err && <Body soft>{err}</Body>}
        {txs.length === 0 && <Body soft>No expenses yet.</Body>}
        {txs.map((t) => (
          <Pressable
            key={t.id}
            onPress={() =>
              api
                .rewind({ transaction_id: t.id })
                .then(setR)
                .catch((e) => setErr((e as Error).message || "Could not rewind. Try again."))
            }
          >
            <Body>{fmtDay(t.occurred_on)}  {t.note ?? t.category} · {rm(t.amount)}</Body>
          </Pressable>
        ))}
      </Card>
    </>
  );
}
