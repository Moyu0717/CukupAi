import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BuddyAvatar } from "@/components/BuddyAvatar";
import { Icon } from "@/components/Icon";
import { MiloSimChart } from "@/components/MiloSimChart";
import { Body, Button, Card, PH, Pill, s } from "@/components/ui";
import { useBuddy } from "@/lib/buddy";
import type { ChatReply, ChatTurn, ProposedAction } from "@/lib/cukup-api";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { api } from "@/lib/supabase";
import { C, rm } from "@/lib/theme";
import { transcribeFile } from "@/lib/voice";

interface Msg extends ChatTurn { reply?: ChatReply }

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const LABEL_KEYS: Record<string, "lblType" | "lblAmount" | "lblCategory" | "lblNote" | "lblDate" | "lblName" | "lblBudget" | "lblPaid" | "lblWho" | "lblExpected" | "lblPlan"> = {
  type: "lblType", amount: "lblAmount", category: "lblCategory", note: "lblNote", date: "lblDate",
  name: "lblName", budget: "lblBudget", paid: "lblPaid", who: "lblWho", expected_date: "lblExpected", plan: "lblPlan",
};
const MONEY_KEYS = new Set(["amount", "budget", "paid"]);
const DATE_KEYS = new Set(["date", "expected_date"]);

const ACT_TITLES: Record<string, "actNewTx" | "actNewEvent" | "actNewOwed" | "actSettle" | "actDeleteTx" | "actCancelEvent" | "actEveryYear" | "actDeleteOwed"> = {
  record_transaction: "actNewTx",
  create_event: "actNewEvent",
  create_receivable: "actNewOwed",
  settle_receivable: "actSettle",
  delete_transaction: "actDeleteTx",
  cancel_event: "actCancelEvent",
  add_yearly_item: "actEveryYear",
  delete_receivable: "actDeleteOwed",
};

export default function Milo() {
  const { setState, state } = useSession();
  const { buddy, setBuddy } = useBuddy();
  const tr = useT();

  const actLabel = (k: string): string => {
    const key = LABEL_KEYS[k];
    return key ? tr[key] : k;
  };

  const actValue = (k: string, v: unknown): string => {
    if (MONEY_KEYS.has(k)) return `RM ${Number(v).toFixed(2)}`;
    if (DATE_KEYS.has(k)) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v));
      if (m) return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
    }
    if (k === "type") return String(v) === "income" ? tr.typeIncome : tr.typeExpense;
    if (k === "category") return String(v).charAt(0).toUpperCase() + String(v).slice(1);
    return String(v);
  };
  const router = useRouter();
  const [msgs, setMsgs] = useState<Msg[]>([{ role: "assistant", content: "" }]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Record<string, string>>({});
  const [actingId, setActingId] = useState<string | null>(null);
  const listRef = useRef<FlatList<Msg>>(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recording, setRecording] = useState(false);

  // Tap to talk, tap again to stop: m4a -> /api/transcribe (ILMU ASR) -> sent to Milo as text
  async function toggleMic() {
    try {
      if (!recording) {
        const p = await requestRecordingPermissionsAsync();
        if (!p.granted) return setMsgs((m) => [...m, { role: "assistant", content: tr.micOff }]);
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        recorder.record();
        setRecording(true);
        return;
      }
      setRecording(false);
      await recorder.stop();
      // expo-audio fills uri only after stop() settles; read it once, after the await
      const uri = recorder.uri;
      // release the mic: leaving recording mode on mutes other audio on the device
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
      if (!uri) {
        setMsgs((m) => [...m, { role: "assistant", content: tr.noAudio }]);
        return;
      }
      setBusy(true);
      const heard = await transcribeFile(uri);
      setBusy(false);
      if (heard) await send(heard);
      else setMsgs((m) => [...m, { role: "assistant", content: tr.voiceEmpty }]);
    } catch (e) {
      setRecording(false);
      setBusy(false);
      setMsgs((m) => [...m, { role: "assistant", content: (e as Error).message }]);
    }
  }

  async function send(spoken?: string) {
    const message = (spoken ?? text).trim();
    if (!message) return;
    setText("");
    const history = msgs.slice(-10).map(({ role, content }) => ({ role, content }));
    setMsgs((m) => [...m, { role: "user", content: message }]);
    setBusy(true);
    try {
      const persona = buddy.persona === "cheeky" ? "sassy" : buddy.persona;
      const reply = await api.chat(message, history, persona);
      setMsgs((m) => [...m, { role: "assistant", content: reply.reply, reply }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "assistant", content: (e as Error).message }]);
    } finally {
      setBusy(false);
    }
  }

  async function act(a: ProposedAction, ok: boolean) {
    if (actingId) return;
    setActingId(a.id);
    try {
      if (ok) setState(await api.confirm(a.id));
      else await api.reject(a.id);
      setDone((d) => ({ ...d, [a.id]: ok ? tr.doneSaved : tr.doneCancelled }));
    } catch (e) {
      setDone((d) => ({ ...d, [a.id]: (e as Error).message }));
    } finally {
      setActingId(null);
    }
  }

  const firstLine = state ? tr.personaLine(buddy.persona, rm(state.today_budget.left)) : "…";

  const render = ({ item, index }: { item: Msg; index: number }) => (
    <View style={{ alignItems: item.role === "user" ? "flex-end" : "flex-start", gap: 6 }}>
      <View style={{ maxWidth: "85%", padding: 12, borderRadius: 16, backgroundColor: item.role === "user" ? C.forest : C.card }}>
        <Text style={{ color: item.role === "user" ? "#fff" : C.ink, fontSize: 15 }}>{index === 0 ? firstLine : item.content}</Text>
      </View>
      {item.reply?.actions.map((a) => {
        const titleKey = ACT_TITLES[a.tool_name];
        const rows = a.tool_name === "add_yearly_item"
          ? (() => {
              const birthDay = String(a.args.birth_day ?? "");
              const mon = MONTHS[Number(a.args.birth_month) - 1] ?? "";
              const name = a.args.name != null ? `${a.args.name}` : null;
              const yearly = birthDay && mon ? `${tr.everyYearLabel}: ${birthDay} ${mon}` : null;
              const budget = a.args.budget_sen != null ? `RM ${(Number(a.args.budget_sen) / 100).toFixed(2)}` : null;
              return [name, yearly, budget].filter((r): r is string => r != null).map((text, i) => ({ k: ["name", "yearly", "budget"][i], text }));
            })()
          : Object.entries(a.args).filter(([k, v]) => v != null && !k.endsWith("_id") && k !== "relation").map(([k, v]) => ({ k, text: k === "description" || k === "label" ? String(v) : `${actLabel(k)}: ${actValue(k, v)}` }));
        return (
          <Card key={a.id} style={{ width: "85%" }}>
            <Pill tone={a.possible_duplicate ? "warn" : "sage"}>{a.possible_duplicate ? tr.possibleDup : titleKey ? tr[titleKey] : tr.actOther}</Pill>
            {rows.map((r) => <Body key={r.k}>{r.text}</Body>)}
            {done[a.id] ? <Body soft>{done[a.id]}</Body> : (
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}><Button title={actingId === a.id ? tr.savingBtn : a.tool_name === "delete_transaction" || a.tool_name === "cancel_event" || a.tool_name === "delete_receivable" ? tr.yesDelete : tr.confirmBtn} variant={a.tool_name === "delete_transaction" || a.tool_name === "cancel_event" || a.tool_name === "delete_receivable" ? "danger" : "primary"} onPress={() => act(a, true)} disabled={actingId != null} /></View>
                <View style={{ flex: 1 }}><Button title={tr.cancelBtn} variant="ghost" onPress={() => act(a, false)} disabled={actingId != null} /></View>
              </View>
            )}
          </Card>
        );
      })}
      {item.reply?.preview && <Body soft>{tr.safeToSpend(rm(item.reply.preview.safe_to_spend_before), rm(item.reply.preview.safe_to_spend_after))}</Body>}
      {item.reply?.rewind && <Body soft>{tr.rewindLine(item.reply.rewind.count, rm(item.reply.rewind.amount), item.reply.rewind.extra_days_covered)}</Body>}
      {item.reply?.simulation && item.role === "assistant" && (
        <Card style={{ width: "85%" }}>
          <MiloSimChart baseline={item.reply.simulation.baseline.days} simulated={item.reply.simulation.simulated.days} />
        </Card>
      )}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.cream }} edges={["top"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 8 }}>
          <Pressable
            accessibilityLabel={tr.back}
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ fontSize: 24, color: C.ink }}>‹</Text>
          </Pressable>
          <BuddyAvatar look={buddy.look} size={46} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontSize: 16, fontWeight: "800", color: C.ink }}>{buddy.name}</Text>
            <Text style={{ fontSize: 12, color: C.ink }} numberOfLines={1}>
              {buddy.persona === "gentle" ? tr.personaGentle : buddy.persona === "cheeky" ? tr.personaCheeky : tr.personaCoach} · EN / BM / 中文
            </Text>
          </View>
          <Pressable
            accessibilityLabel={tr.customiseBuddy}
            onPress={() => router.push("/buddy")}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, alignItems: "center", justifyContent: "center" }}
          >
            <Icon name="pencil" size={20} color={C.ink} />
          </Pressable>
        </View>
        <View style={{ flexDirection: "row", gap: 6, paddingHorizontal: 16, paddingBottom: 8 }}>
          {([["gentle", tr.personaGentle], ["cheeky", tr.personaCheeky], ["coach", tr.personaCoach]] as const).map(([p, label]) => (
            <Pressable
              key={p}
              accessibilityLabel={label}
              onPress={() => setBuddy({ ...buddy, persona: p })}
              style={{ flex: 1, borderRadius: 999, paddingVertical: 6, backgroundColor: buddy.persona === p ? C.forest : C.sand, alignItems: "center" }}
            >
              <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: "600", color: buddy.persona === p ? "#fff" : C.ink }}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <FlatList ref={listRef} data={msgs} renderItem={render} keyExtractor={(_, i) => String(i)} contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled" onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })} />
        <View style={{ flexDirection: "row", gap: 8, padding: 12, borderTopWidth: 1, borderColor: C.line }}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder={busy ? tr.thinking(buddy.name) : tr.chatPh} placeholderTextColor={PH} value={text} onChangeText={setText} onSubmitEditing={() => send()} editable={!busy} />
          {text.trim() ? (
            <Button title={tr.btnSend} onPress={() => send()} disabled={busy} />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={recording ? tr.micStop : tr.micTalk}
              onPress={toggleMic}
              disabled={busy && !recording}
              style={({ pressed }) => [s.btn, { backgroundColor: recording ? C.riskBg : C.forest, opacity: busy && !recording ? 0.5 : pressed ? 0.85 : 1 }]}
            >
              {recording ? <Icon name="stop" color={C.risk} /> : <Icon name="mic" color="#fff" />}
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
