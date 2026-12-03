import { useCallback, useRef, useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Body, Button, Card, H1, Label, Pill, Screen, s } from "@/components/ui";
import { CATEGORIES, type PendingAction, type Transaction } from "@/lib/cukup-api";
import { useSession } from "@/lib/session";
import { useT } from "@/lib/i18n";
import { api } from "@/lib/supabase";
import { C, fmtDay, rm } from "@/lib/theme";

export default function Records() {
  const { setState } = useSession();
  const tr = useT();
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [pending, setPending] = useState<PendingAction[]>([]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [category, setCategory] = useState<string>("food");
  const [err, setErr] = useState<string | null>(null);
  // set only after a possible_duplicate 409, cleared when the user edits the form
  const [forceNext, setForceNext] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const savingRef = useRef(false);

  const load = useCallback(() => {
    api.transactions(50).then((x) => setTxs(x.transactions)).catch(() => undefined);
    api.pendingActions().then((x) => setPending(x.actions)).catch(() => undefined);
  }, []);
  useFocusEffect(load);

  async function add() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      setErr(null);
      await api.addTransaction({ type: "expense", amount: Number(amount), category, note: note || undefined, force: forceNext });
      setAmount("");
      setNote("");
      setForceNext(false);
      const [s] = await Promise.all([api.state(), Promise.resolve(load())]);
      setState(s);
    } catch (e) {
      const x = e as { code?: string; message: string };
      if (x.code === "possible_duplicate") {
        setForceNext(true);
        setErr("Looks like a duplicate. Tap Add again to save anyway.");
        setTimeout(() => setErr(null), 8000);
      } else {
        setErr(x.message);
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // editing the entry invalidates the duplicate warning — never force a changed form
  const editAmount = (v: string) => { setAmount(v); setForceNext(false); setErr(null); };
  const editNote = (v: string) => { setNote(v); setForceNext(false); setErr(null); };

  async function decide(id: string, ok: boolean) {
    try {
      if (ok) setState(await api.confirm(id));
      else await api.reject(id);
      load();
    } catch (e) {
      setErr((e as Error).message || "Could not update the pending record.");
    }
  }

  async function remove(id: string) {
    if (deleting) return;
    setDeleting(id);
    try {
      await api.deleteTransaction(id);
      load();
      setState(await api.state());
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <Screen>
      <H1>{tr.records}</H1>
      {pending.length > 0 && (
        <Card style={{ backgroundColor: C.warnBg }}>
          <Label>From your notifications — confirm?</Label>
          {pending.map((p) => (
            <View key={p.id} style={{ gap: 6 }}>
              <Body>{String(p.args.note ?? p.args.category)} · {rm(Number(p.args.amount))} ({String(p.args.type)})</Body>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}><Button title={tr.confirmBtn} onPress={() => decide(p.id, true)} /></View>
                <View style={{ flex: 1 }}><Button title={tr.ignoreBtn} variant="ghost" onPress={() => decide(p.id, false)} /></View>
              </View>
            </View>
          ))}
        </Card>
      )}
      <Card>
        <Label>{tr.addExpense}</Label>
        <TextInput style={s.input} placeholder="Amount (RM)" keyboardType="decimal-pad" value={amount} onChangeText={editAmount} />
        <TextInput style={s.input} placeholder="Note (optional)" value={note} onChangeText={editNote} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {CATEGORIES.filter((c) => !["salary", "allowance"].includes(c)).map((c) => (
            <Pressable key={c} onPress={() => setCategory(c)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: category === c ? C.forest : C.sand }}>
              <Text style={{ color: category === c ? "#fff" : C.ink, fontSize: 13 }}>{c}</Text>
            </Pressable>
          ))}
        </View>
        {err && <Text style={{ color: C.risk }}>{err}</Text>}
        <Button title={saving ? tr.savingBtn : forceNext ? tr.saveAnyway : tr.addBtn} onPress={add} disabled={saving || !(Number(amount) > 0)} />
      </Card>
      <Card>
        <Label>{tr.history}</Label>
        {txs.map((t) => (
          <View key={t.id} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4, opacity: deleting === t.id ? 0.4 : 1 }}>
            <Body>{fmtDay(t.occurred_on)}  {t.note ?? t.category}</Body>
            <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
              {t.source === "notification" && <Pill tone="muted">auto</Pill>}
              <Text style={{ color: t.type === "income" ? C.forest : C.ink, fontWeight: "600" }}>{t.type === "income" ? "+" : "-"}{rm(t.amount)}</Text>
              <Pressable
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`${tr.deleteBtn} ${t.note ?? t.category}`}
                disabled={deleting === t.id}
                onPress={() => Alert.alert(
                  tr.deleteRecordTitle,
                  tr.deleteRecordBody(t.note ?? t.category, rm(t.amount), fmtDay(t.occurred_on)),
                  [
                    { text: tr.cancelBtn, style: "cancel" },
                    { text: tr.deleteBtn, style: "destructive", onPress: () => void remove(t.id) },
                  ],
                )}
                style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}
              >
                <Text style={{ color: C.inkSoft, fontSize: 16 }}>✕</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
