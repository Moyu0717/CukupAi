import { useCallback, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Body, Button, Card, H1, Label, Pill, Screen, s } from "@/components/ui";
import { CATEGORIES, type PendingAction, type Transaction } from "@/lib/cukup-api";
import { useSession } from "@/lib/session";
import { api } from "@/lib/supabase";
import { C, fmtDay, rm } from "@/lib/theme";

export default function Records() {
  const { setState } = useSession();
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [pending, setPending] = useState<PendingAction[]>([]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [category, setCategory] = useState<string>("food");
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => {
    api.transactions(50).then((x) => setTxs(x.transactions)).catch(() => undefined);
    api.pendingActions().then((x) => setPending(x.actions)).catch(() => undefined);
  }, []);
  useFocusEffect(load);

  async function add(force = false) {
    try {
      setErr(null);
      await api.addTransaction({ type: "expense", amount: Number(amount), category, note: note || undefined, force });
      setAmount("");
      setNote("");
      setState(await api.state());
      load();
    } catch (e) {
      const x = e as { code?: string; message: string };
      setErr(x.code === "possible_duplicate" ? "Looks like a duplicate. Tap Add again to save anyway." : x.message);
      if (x.code === "possible_duplicate") setTimeout(() => setErr(null), 8000);
    }
  }

  async function decide(id: string, ok: boolean) {
    if (ok) setState(await api.confirm(id));
    else await api.reject(id);
    load();
  }

  return (
    <Screen>
      <H1>Records</H1>
      {pending.length > 0 && (
        <Card style={{ backgroundColor: C.warnBg }}>
          <Label>From your notifications — confirm?</Label>
          {pending.map((p) => (
            <View key={p.id} style={{ gap: 6 }}>
              <Body>{String(p.args.note ?? p.args.category)} · {rm(Number(p.args.amount))} ({String(p.args.type)})</Body>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}><Button title="Confirm" onPress={() => decide(p.id, true)} /></View>
                <View style={{ flex: 1 }}><Button title="Ignore" variant="ghost" onPress={() => decide(p.id, false)} /></View>
              </View>
            </View>
          ))}
        </Card>
      )}
      <Card>
        <Label>Add expense</Label>
        <TextInput style={s.input} placeholder="Amount (RM)" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />
        <TextInput style={s.input} placeholder="Note (optional)" value={note} onChangeText={setNote} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {CATEGORIES.filter((c) => !["salary", "allowance"].includes(c)).map((c) => (
            <Pressable key={c} onPress={() => setCategory(c)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: category === c ? C.forest : C.sand }}>
              <Text style={{ color: category === c ? "#fff" : C.ink, fontSize: 13 }}>{c}</Text>
            </Pressable>
          ))}
        </View>
        {err && <Text style={{ color: C.risk }}>{err}</Text>}
        <Button title="Add" onPress={() => add(err?.startsWith("Looks like") ?? false)} disabled={!(Number(amount) > 0)} />
      </Card>
      <Card>
        <Label>History</Label>
        {txs.map((t) => (
          <View key={t.id} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
            <Body>{fmtDay(t.occurred_on)}  {t.note ?? t.category}</Body>
            <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
              {t.source === "notification" && <Pill tone="muted">auto</Pill>}
              <Text style={{ color: t.type === "income" ? C.forest : C.ink, fontWeight: "600" }}>{t.type === "income" ? "+" : "-"}{rm(t.amount)}</Text>
            </View>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
