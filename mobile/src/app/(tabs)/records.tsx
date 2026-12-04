import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { Icon } from "@/components/Icon";
import { Button, PH, s } from "@/components/ui";
import { PageHeader } from "@/components/PageHeader";
import { SegTabs } from "@/components/SegTabs";
import { CATEGORIES, type LifeEvent, type PendingAction, type Transaction } from "@/lib/cukup-api";
import { useSession } from "@/lib/session";
import { useT } from "@/lib/i18n";
import { api } from "@/lib/supabase";
import { todayMY } from "@/lib/today-cache";
import { C, fmtDay, glass, rm, shadow, shadowLift } from "@/lib/theme";

type Tab = "all" | "confirm" | "owed";

export default function Records() {
  const { setState, state } = useSession();
  const tr = useT();
  const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>("all");
  useEffect(() => {
    if (tabParam === "all" || tabParam === "confirm" || tabParam === "owed") setTab(tabParam);
  }, [tabParam]);
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [plans, setPlans] = useState<LifeEvent[]>([]);
  const [planId, setPlanId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction[]>([]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [category, setCategory] = useState<string>("food");
  const [txType, setTxType] = useState<"expense" | "income">("expense");
  const [dateMode, setDateMode] = useState<"today" | "yesterday" | "other">("today");
  const [otherDate, setOtherDate] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [errAt, setErrAt] = useState<"add" | "owed" | "repay" | "list" | null>(null);
  const fail = (msg: string, at: "add" | "owed" | "repay" | "list") => { setErr(msg); setErrAt(at); };
  const clearErr = () => { setErr(null); setErrAt(null); };
  const [settlingId, setSettlingId] = useState<string | null>(null);
  const [decidingId, setDecidingId] = useState<string | null>(null);
  // set only after a possible_duplicate 409, cleared when the user edits the form
  const [forceNext, setForceNext] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [owedOpen, setOwedOpen] = useState(false);
  const [owedWho, setOwedWho] = useState("");
  const [owedAmount, setOwedAmount] = useState("");
  const [owedDate, setOwedDate] = useState("");
  const [savingOwed, setSavingOwed] = useState(false);
  const [repayId, setRepayId] = useState<string | null>(null);
  const [repayMode, setRepayMode] = useState<"all" | "some">("all");
  const [repayAmount, setRepayAmount] = useState("");
  const [repaying, setRepaying] = useState(false);
  const savingRef = useRef(false);

  // add-record bottom sheet (opened by the floating + button)
  const [addOpen, setAddOpen] = useState(false);

  // edit-record sheet
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editType, setEditType] = useState<"expense" | "income">("expense");
  const [editAmountStr, setEditAmountStr] = useState("");
  const [editNoteStr, setEditNoteStr] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editCategory, setEditCategory] = useState("food");
  const [editPlanId, setEditPlanId] = useState<string | null>(null);
  const [editErr, setEditErr] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const editSavingRef = useRef(false);
  const editCategories = editType === "income" ? ["allowance", "salary", "other"] : CATEGORIES.filter((c) => !["salary", "allowance"].includes(c));

  // strip spaces and thousands separators before parsing typed amounts ("1,000" -> 1000)
  const num = (raw: string) => Number(raw.replace(/[\s,]/g, ""));
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  const load = useCallback(() => {
    api.transactions(200).then((x) => setTxs(x.transactions)).catch(() => undefined);
    api.pendingActions().then((x) => setPending(x.actions)).catch(() => undefined);
    api.events().then((x) => setPlans(x.events.filter((e) => e.status === "planned"))).catch(() => undefined);
  }, []);
  useFocusEffect(load);

  const weekSpent = useMemo(() => {
    const from = state?.today ?? todayMY();
    const d = new Date(`${from}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 6);
    const fromStr = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
    return txs
      .filter((t) => t.type === "expense" && t.occurred_on >= fromStr && t.occurred_on <= from)
      .reduce((sum, t) => sum + t.amount, 0);
  }, [txs, state?.today]);

  const showBank = pending.length > 0 && (tab === "all" || tab === "confirm");
  const today = state?.today ?? "";

  // All-tab month view: the selected month as "YYYY-MM" (local dates). Held as null until the
  // server's today arrives, so a wrong phone clock can't open the view on the wrong month.
  const [month, setMonth] = useState<string | null>(null);
  useEffect(() => {
    if (today && month === null) setMonth(today.slice(0, 7));
  }, [today, month]);
  const monthBase = month ?? (today || todayMY()).slice(0, 7);
  const monthLabel = useMemo(() => {
    const [y, m] = monthBase.split("-").map(Number);
    const lang = state?.profile.language;
    return lang === "zh" ? `${y}年${m}月` : `${tr.monthNames[m - 1] ?? ""} ${y}`;
  }, [monthBase, state?.profile.language, tr]);
  const shiftMonth = (delta: number) => {
    const [y, m] = monthBase.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  };
  const monthTxs = useMemo(() => txs.filter((t) => t.occurred_on.slice(0, 7) === monthBase), [txs, monthBase]);
  // The initial load only fetches the latest 200 records; if the selected month is older than
  // the oldest loaded one, page back with a bigger limit until the month is covered.
  const [fetchingMonth, setFetchingMonth] = useState(false);
  const deepFetchedFor = useRef<string | null>(null);
  useEffect(() => {
    const oldest = txs.length > 0 ? txs.reduce((min, t) => (t.occurred_on < min ? t.occurred_on : min), txs[0].occurred_on) : "";
    if (!month || month >= oldest || deepFetchedFor.current === month) {
      setFetchingMonth(false);
      return;
    }
    deepFetchedFor.current = month;
    let cancelled = false;
    setFetchingMonth(true);
    (async () => {
      try {
        let limit = 200;
        for (let i = 0; i < 6; i++) {
          const x = await api.transactions(limit);
          if (cancelled) return;
          const oldestFetched = x.transactions.length ? x.transactions.reduce((min, t) => (t.occurred_on < min ? t.occurred_on : min), x.transactions[0].occurred_on) : oldest;
          if (month >= oldestFetched || x.transactions.length < limit) {
            setTxs(x.transactions);
            break;
          }
          limit *= 3;
        }
      } catch {
        // leave whatever was already loaded; the list still renders
      } finally {
        if (!cancelled) setFetchingMonth(false);
      }
    })();
    return () => { cancelled = true; };
  }, [month, txs]);
  const monthTotals = useMemo(() => {
    let spent = 0;
    let income = 0;
    for (const t of monthTxs) {
      if (t.type === "expense") spent += t.amount;
      else income += t.amount;
    }
    return { spent, income, balance: income - spent };
  }, [monthTxs]);
  // group by occurred_on (Map keeps rows in API order within a day), then newest day first
  const dayGroups = useMemo(() => {
    const byDay = new Map<string, Transaction[]>();
    for (const t of monthTxs) {
      const list = byDay.get(t.occurred_on);
      if (list) list.push(t);
      else byDay.set(t.occurred_on, [t]);
    }
    return [...byDay.entries()].sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0)).map(([day, txsOfDay]) => ({ day, txs: txsOfDay }));
  }, [monthTxs]);
  const daySpentSum = (dayTxs: Transaction[]) => dayTxs.reduce((sum, t) => sum + (t.type === "expense" ? t.amount : 0), 0);
  const yesterday = useMemo(() => {
    if (!today) return "";
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  }, [today]);

  // accepts "YYYY-M-D", "D/M/YYYY", "D-M-YYYY"; returns "YYYY-MM-DD" or null
  function normalizeAddDate(raw: string): string | null {
    const m = raw.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$|^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (!m) return null;
    const [y, mo, d] = m[1] ? [Number(m[1]), Number(m[2]), Number(m[3])] : [Number(m[6]), Number(m[5]), Number(m[4])];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  const showOwed = tab === "owed" || (tab === "all" && (state?.receivables.length ?? 0) > 0);

  const typeCategories = txType === "income" ? ["allowance", "salary", "other"] : CATEGORIES.filter((c) => !["salary", "allowance"].includes(c));
  const switchType = (t: "expense" | "income") => {
    if (t === txType) return;
    setTxType(t);
    setCategory(t === "income" ? "allowance" : "food");
    setPlanId(null);
    setForceNext(false);
    clearErr();
  };

  async function add() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      clearErr();
      let occurred_on: string | undefined;
      if (dateMode === "other") {
        const converted = normalizeAddDate(otherDate);
        if (!converted) {
          fail(tr.badDate, "add");
          return;
        }
        if (today && converted > today) {
          fail(tr.futureDate, "add");
          return;
        }
        occurred_on = converted;
      } else if (dateMode === "yesterday") {
        occurred_on = yesterday || undefined;
      } else {
        occurred_on = today || undefined;
      }
      await api.addTransaction({ type: txType, amount: num(amount), category, note: note || undefined, force: forceNext, occurred_on, event_id: planId ?? undefined });
      setAmount("");
      setNote("");
      setForceNext(false);
      setPlanId(null);
      setDateMode("today");
      setOtherDate("");
      const [s] = await Promise.all([api.state(), Promise.resolve(load())]);
      setState(s);
      setAddOpen(false);
    } catch (e) {
      const x = e as { code?: string; message: string };
      if (x.code === "possible_duplicate") {
        setForceNext(true);
        fail(tr.dupWarning, "add");
        setTimeout(() => clearErr(), 8000);
      } else {
        fail(x.message, "add");
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // editing the entry invalidates the duplicate warning — never force a changed form
  const editAmount = (v: string) => { setAmount(v); setForceNext(false); clearErr(); };
  const editNote = (v: string) => { setNote(v); setForceNext(false); clearErr(); };
  const editDateMode = (m: "today" | "yesterday" | "other") => { setDateMode(m); setForceNext(false); clearErr(); };
  const editOtherDate = (v: string) => { setOtherDate(v); setForceNext(false); clearErr(); };

  async function decide(id: string, ok: boolean) {
    if (decidingId) return;
    setDecidingId(id);
    try {
      if (ok) setState(await api.confirm(id));
      else await api.reject(id);
      load();
    } catch (e) {
      fail((e as Error).message || "Could not update the pending record.", "list");
    } finally {
      setDecidingId(null);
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
      fail((e as Error).message, "list");
    } finally {
      setDeleting(null);
    }
  }

  async function settle(id: string) {
    if (settlingId) return;
    setSettlingId(id);
    try {
      clearErr();
      await api.settleReceivable(id);
      setState(await api.state());
      setRepayId(null);
      setRepayMode("all");
      setRepayAmount("");
    } catch (e) {
      fail((e as Error).message, "repay");
    } finally {
      setSettlingId(null);
    }
  }

  function deleteOwed(id: string, who: string) {
    Alert.alert(tr.deleteItemTitle, tr.deleteOwedBody(who), [
      { text: tr.cancelBtn, style: "cancel" },
      {
        text: tr.yesDelete,
        style: "destructive",
        onPress: () => {
          void (async () => {
            try {
              clearErr();
              await api.deleteReceivable(id);
              setState(await api.state());
            } catch (e) {
              fail((e as Error).message, "list");
            }
          })();
        },
      },
    ]);
  }

  async function settleSome(id: string, remaining: number) {
    const v = num(repayAmount);
    if (!(v > 0) || v >= remaining) {
      fail(tr.badNumber, "repay");
      return;
    }
    if (repaying) return;
    setRepaying(true);
    try {
      clearErr();
      await api.settleReceivable(id, v);
      setState(await api.state());
      setRepayId(null);
      setRepayMode("all");
      setRepayAmount("");
    } catch (e) {
      fail((e as Error).message, "repay");
    } finally {
      setRepaying(false);
    }
  }

  function openEdit(t: Transaction) {
    setEditingTx(t);
    setEditType(t.type);
    setEditAmountStr(String(t.amount));
    setEditNoteStr(t.note ?? "");
    setEditDate(`${new Date(`${t.occurred_on}T00:00:00Z`).getUTCDate()}/${new Date(`${t.occurred_on}T00:00:00Z`).getUTCMonth() + 1}/${new Date(`${t.occurred_on}T00:00:00Z`).getUTCFullYear()}`);
    setEditCategory(t.category);
    setEditPlanId(t.event_id ?? null);
    setEditErr(null);
  }

  async function saveEdit() {
    const t = editingTx;
    if (!t || editSavingRef.current) return;
    editSavingRef.current = true;
    setEditSaving(true);
    try {
      setEditErr(null);
      const patch: { amount?: number; category?: string; note?: string | null; occurred_on?: string; type?: "expense" | "income"; event_id?: string | null } = {};
      if (editType !== t.type) patch.type = editType;
      if (editType === "income") {
        if (t.event_id !== null) patch.event_id = null;
      } else if ((editPlanId ?? null) !== (t.event_id ?? null)) {
        patch.event_id = editPlanId;
      }
      const amt = num(editAmountStr);
      if (amt !== t.amount) patch.amount = amt;
      if (editCategory !== t.category) patch.category = editCategory;
      if ((editNoteStr || null) !== t.note) patch.note = editNoteStr || null;
      const converted = normalizeAddDate(editDate);
      if (!converted) {
        setEditErr(tr.badDate);
        return;
      }
      if (today && converted > today) {
        setEditErr(tr.futureDate);
        return;
      }
      if (converted !== t.occurred_on) patch.occurred_on = converted;
      if (Object.keys(patch).length === 0) {
        setEditingTx(null);
        return;
      }
      await api.updateTransaction(t.id, patch);
      setEditingTx(null);
      load();
      setState(await api.state());
    } catch {
      setEditErr(tr.editFailed);
    } finally {
      editSavingRef.current = false;
      setEditSaving(false);
    }
  }

  // accepts "YYYY-M-D", "D/M/YYYY", "D-M-YYYY"; returns "YYYY-MM-DD" or null
  function normalizeOwedDate(raw: string): string | null {    const m = raw.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$|^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (!m) return null;
    const [y, mo, d] = m[1] ? [Number(m[1]), Number(m[2]), Number(m[3])] : [Number(m[6]), Number(m[5]), Number(m[4])];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  async function saveOwed() {
    if (savingOwed || !owedWho.trim() || !(num(owedAmount) > 0)) return;
    const expected = owedDate.trim() ? normalizeOwedDate(owedDate) : "";
    if (owedDate.trim() && !expected) {
      fail(tr.badDate, "owed");
      return;
    }
    setSavingOwed(true);
    try {
      clearErr();
      await api.addReceivable({ who: owedWho.trim(), amount: num(owedAmount), expected_date: expected || undefined });
      setOwedWho("");
      setOwedAmount("");
      setOwedDate("");
      setOwedOpen(false);
      setState(await api.state());
    } catch (e) {
      fail((e as Error).message, "owed");
    } finally {
      setSavingOwed(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.page }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <View style={{ paddingHorizontal: 20 }}>
          <PageHeader title={tr.records} subtitle={tr.recordsSub(rm(weekSpent))} image={require("../../../assets/cukup/records-wallet.webp")} />
        </View>
        <View style={{ paddingHorizontal: 20, gap: 14 }}>
          {err && errAt === "list" && <Text style={{ color: C.risk, fontSize: 13 }}>{err}</Text>}

          <SegTabs
            tabs={[
              { key: "all" as Tab, label: tr.tabAll },
              { key: "confirm" as Tab, label: tr.tabToConfirm(pending.length) },
              { key: "owed" as Tab, label: tr.tabOwed },
            ]}
            value={tab}
            onChange={setTab}
          />

          {tab === "confirm" && pending.length === 0 && <Text style={{ fontSize: 13, color: C.inkSoft }}>{tr.nothingToConfirm}</Text>}

          {showBank && (
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: C.ink }}>{tr.fromBank}</Text>
                <Text style={{ fontSize: 11, color: C.inkSoft }}>{tr.savedAfterConfirm}</Text>
              </View>
              {pending.map((p) => {
                const pType = String(p.args.type);
                const pAmount = Number(p.args.amount);
                const pLabel = String(p.args.note ?? p.args.category);
                const pCategory = String(p.args.category);
                return (
                  <View key={p.id} style={{ height: 64, borderRadius: 18, backgroundColor: C.card, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#E0B98E", paddingLeft: 12, paddingRight: 8, flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: "700", color: C.ink }} numberOfLines={1}>{pLabel}</Text>
                      <Text style={{ fontSize: 11, color: C.inkSoft }} numberOfLines={1}>{pCategory}</Text>
                    </View>
                    <Text style={{ fontSize: 14, fontWeight: "800", color: C.ink }}>{pType === "expense" ? "−" : "+"}{rm(pAmount)}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${tr.ignoreBtn} ${pLabel}`}
                      onPress={() => void decide(p.id, false)}
                      disabled={decidingId === p.id}
                      style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: C.line, alignItems: "center", justifyContent: "center", opacity: decidingId === p.id ? 0.5 : 1 }}
                    >
                      <Icon name="close" color={C.inkSoft} size={16} />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${tr.confirmBtn} ${pLabel}`}
                      onPress={() => void decide(p.id, true)}
                      disabled={decidingId === p.id}
                      style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.forestDeep, alignItems: "center", justifyContent: "center", opacity: decidingId === p.id ? 0.5 : 1 }}
                    >
                      <Icon name="check" color="#fff" size={16} />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}

          {showOwed && (
            <View>
              {tab === "owed" && (
                <View style={{ gap: 8 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={tr.addOwed}
                    onPress={() => setOwedOpen((v) => !v)}
                    style={{ alignSelf: "flex-start", borderRadius: 999, backgroundColor: C.night, paddingHorizontal: 14, paddingVertical: 8 }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: "700", color: "#FFFBF5" }}>{tr.addOwed}</Text>
                  </Pressable>
                  {owedOpen && (
                    <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 14, gap: 8 }}>
                      <TextInput style={s.input} placeholderTextColor={PH} placeholder={tr.owedWho} value={owedWho} onChangeText={setOwedWho} />
                      <TextInput style={s.input} placeholderTextColor={PH} placeholder={tr.owedAmount} keyboardType="decimal-pad" value={owedAmount} onChangeText={setOwedAmount} />
                      <TextInput style={s.input} placeholderTextColor={PH} placeholder={tr.owedDate} value={owedDate} onChangeText={setOwedDate} autoCapitalize="none" />
                      {err && errAt === "owed" && <Text style={{ color: C.risk, fontSize: 13 }}>{err}</Text>}
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={tr.saveOwed}
                        onPress={() => void saveOwed()}
                        disabled={savingOwed || !owedWho.trim() || !(num(owedAmount) > 0)}
                        style={({ pressed }) => [s.btn, { backgroundColor: C.forestDeep, opacity: savingOwed || !owedWho.trim() || !(num(owedAmount) > 0) ? 0.5 : pressed ? 0.85 : 1 }]}
                      >
                        <Text style={{ color: "#fff", fontWeight: "600", fontSize: 15 }}>{savingOwed ? tr.savingBtn : tr.saveOwed}</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              )}
              {tab === "owed" && (state?.receivables.length ?? 0) === 0 && !owedOpen && (
                <Text style={{ fontSize: 13, color: C.inkSoft }}>{tr.noOwed}</Text>
              )}
              {(state?.receivables ?? []).map((r) => {
                const remaining = r.amount - r.received;
                return (
                <View key={r.id}>
                <View style={{ backgroundColor: C.leaf, borderRadius: 18, padding: 12, flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 }}>
                  <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.card, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontSize: 14, fontWeight: "800", color: C.ink }}>{r.who.slice(0, 2).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: "700", color: C.ink }} numberOfLines={1}>{r.who} · {rm(remaining)}</Text>
                    <Text style={{ fontSize: 11, color: C.forestDeep }} numberOfLines={1}>
                      {tr.notCashYet}{r.expected_date ? ` · ${tr.dueOn(fmtDay(r.expected_date))}` : ""}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={tr.deleteOwedA11y(r.who)}
                    onPress={() => deleteOwed(r.id, r.who)}
                    hitSlop={10}
                    style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}
                  >
                    <Icon name="close" color={C.inkSoft} size={16} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${tr.gotIt} ${r.who}`}
                    onPress={() => { setRepayId(repayId === r.id ? null : r.id); setRepayMode("all"); setRepayAmount(""); }}
                    style={{ borderRadius: 999, backgroundColor: C.night, paddingHorizontal: 12, paddingVertical: 7 }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#FFFBF5" }}>{tr.gotIt}</Text>
                  </Pressable>
                </View>
                {repayId === r.id && (
                  <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 12, gap: 8, marginBottom: 8 }}>
                    {err && errAt === "repay" && <Text style={{ color: C.risk, fontSize: 13 }}>{err}</Text>}
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      {([["all", tr.payAll], ["some", tr.paySome]] as const).map(([key, label]) => (
                        <Pressable key={key} onPress={() => setRepayMode(key)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: repayMode === key ? C.forest : C.sand }}>
                          <Text style={{ color: repayMode === key ? "#fff" : C.ink, fontSize: 13 }}>{label}</Text>
                        </Pressable>
                      ))}
                    </View>
                    {repayMode === "some" && (
                      <>
                        <TextInput style={s.input} placeholderTextColor={PH} placeholder={tr.howMuchBack} keyboardType="decimal-pad" value={repayAmount} onChangeText={setRepayAmount} />
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={tr.saveRepay}
                          onPress={() => void settleSome(r.id, remaining)}
                          disabled={repaying}
                          style={({ pressed }) => [s.btn, { backgroundColor: C.forestDeep, opacity: repaying ? 0.5 : pressed ? 0.85 : 1 }]}
                        >
                          <Text style={{ color: "#fff", fontWeight: "600", fontSize: 15 }}>{repaying ? tr.savingBtn : tr.saveRepay}</Text>
                        </Pressable>
                      </>
                    )}
                    {repayMode === "all" && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${tr.gotIt} ${r.who}`}
                        onPress={() => void settle(r.id)}
                        disabled={settlingId === r.id}
                        style={({ pressed }) => [s.btn, { backgroundColor: C.forestDeep, opacity: settlingId === r.id ? 0.5 : pressed ? 0.85 : 1 }]}
                      >
                        <Text style={{ color: "#fff", fontWeight: "600", fontSize: 15 }}>{tr.gotIt}</Text>
                      </Pressable>
                    )}
                  </View>
                )}
                </View>
                );
              })}
            </View>
          )}

          {tab === "all" && (
            <>
              <View style={{ backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 12, ...shadow }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <Pressable accessibilityRole="button" accessibilityLabel={tr.prevMonth} onPress={() => shiftMonth(-1)} hitSlop={10} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.sand, alignItems: "center", justifyContent: "center" }}>
                    <Icon name="chevronLeft" color={C.ink} size={16} />
                  </Pressable>
                  <Text style={{ fontSize: 16, fontWeight: "800", color: C.ink }}>{monthLabel}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={tr.nextMonth} onPress={() => shiftMonth(1)} hitSlop={10} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.sand, alignItems: "center", justifyContent: "center" }}>
                    <Icon name="chevronRight" color={C.ink} size={16} />
                  </Pressable>
                </View>
                <View style={{ flexDirection: "row" }}>
                  {([["spent", tr.monthSpent, monthTotals.spent, C.ink], ["income", tr.monthIncome, monthTotals.income, C.forestDeep], ["balance", tr.monthBalance, monthTotals.balance, monthTotals.balance < 0 ? C.risk : C.ink]] as const).map(([key, label, value, color]) => (
                    <View key={key} style={{ flex: 1, alignItems: "center", gap: 3 }}>
                      <Text style={{ fontSize: 11, fontWeight: "700", color: C.inkSoft }}>{label}</Text>
                      <Text style={{ fontSize: 15, fontWeight: "800", color }} numberOfLines={1} adjustsFontSizeToFit>
                        {(key === "balance" && value >= 0 ? "+" : key === "income" ? "+" : "-")}{rm(value < 0 ? -value : value)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              {fetchingMonth && <Text style={{ fontSize: 12, color: C.inkSoft, textAlign: "center" }}>{tr.loadingMonth}</Text>}

              {dayGroups.length === 0 && !fetchingMonth && (
                <Text style={{ fontSize: 13, color: C.inkSoft, textAlign: "center", paddingVertical: 24 }}>{tr.noRecordsMonth}</Text>
              )}

              {dayGroups.map((g) => {
                const dayNum = Number(g.day.slice(8, 10));
                const wd = new Date(`${g.day}T00:00:00Z`).getUTCDay();
                const lang = state?.profile.language;
                const dayLabel = lang === "zh" ? `${dayNum}月${Number(g.day.slice(5, 7))}日` : `${dayNum} ${tr.monthNamesShort[Number(g.day.slice(5, 7)) - 1] ?? ""}`;
                const spentSum = daySpentSum(g.txs);
                return (
                  <View key={g.day} style={{ gap: 6 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 2 }}>
                      <Text style={{ fontSize: 13, fontWeight: "700", color: C.ink }}>
                        {dayLabel} · {tr.weekdaysShort[wd]}
                      </Text>
                      <Text style={{ fontSize: 12, color: C.inkSoft }}>{tr.daySpent(rm(spentSum))}</Text>
                    </View>
                    {g.txs.map((t) => (
                      <Pressable
                        key={t.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${tr.editRecord} ${t.note ?? t.category}`}
                        onPress={() => openEdit(t)}
                        onLongPress={() => Alert.alert(
                          tr.deleteRecordTitle,
                          tr.deleteRecordBody(t.note ?? t.category, rm(t.amount), fmtDay(t.occurred_on)),
                          [
                            { text: tr.cancelBtn, style: "cancel" },
                            { text: tr.deleteBtn, style: "destructive", onPress: () => void remove(t.id) },
                          ],
                        )}
                        delayLongPress={350}
                        style={{ height: 56, borderRadius: 16, backgroundColor: C.card, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 12, opacity: deleting === t.id ? 0.4 : 1 }}
                      >
                        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.butter, alignItems: "center", justifyContent: "center" }}>
                          <Text style={{ fontSize: 15, fontWeight: "800", color: C.ink }}>{(t.category[0] ?? "").toUpperCase()}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13.5, fontWeight: "700", color: C.ink }} numberOfLines={1}>{t.note ?? cap(t.category)}</Text>
                          <Text style={{ fontSize: 10.5, color: C.inkSoft }} numberOfLines={1}>{cap(t.category)}{t.source === "notification" ? " · auto" : ""}</Text>
                        </View>
                        <Text style={{ fontSize: 14, fontWeight: "700", color: t.type === "income" ? C.forestDeep : C.ink }}>
                          {t.type === "income" ? "+" : "-"}{t.amount.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                );
              })}
            </>
          )}
        </View>
      </ScrollView>

      {tab === "all" && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr.addRecord}
          onPress={() => setAddOpen(true)}
          style={({ pressed }) => [{ position: "absolute", right: 20, bottom: 24, width: 56, height: 56, borderRadius: 28, backgroundColor: C.forest, alignItems: "center", justifyContent: "center", ...shadowLift }, pressed && { opacity: 0.85 }]}
        >
          <Icon name="plus" color="#fff" size={26} strokeWidth={2.5} />
        </Pressable>
      )}

      <Modal transparent animationType="slide" visible={addOpen} onRequestClose={() => setAddOpen(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
          <Pressable style={{ flex: 1 }} onPress={() => setAddOpen(false)} accessibilityLabel={tr.cancelBtn} />
          <View style={{ backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 17, fontWeight: "800", color: C.ink }}>{tr.addRecord}</Text>
              <Pressable
                onPress={() => setAddOpen(false)}
                accessibilityLabel={tr.cancelBtn}
                hitSlop={10}
                style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: C.page }}
              >
                <Icon name="close" color={C.inkSoft} size={16} />
              </Pressable>
            </View>
            <View style={{ flexDirection: "row", height: 38, padding: 4, gap: 4, borderRadius: 19, ...glass }}>
              {([["expense", tr.typeExpense], ["income", tr.typeIncome]] as const).map(([key, label]) => {
                const selected = txType === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => switchType(key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    style={{ flex: 1, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: selected ? C.night : "transparent" }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: selected ? "700" : "600", color: selected ? "#FFFBF5" : C.inkSoft }}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput style={s.input} placeholderTextColor={PH} placeholder={tr.amountPh} keyboardType="decimal-pad" value={amount} onChangeText={editAmount} />
            <TextInput style={s.input} placeholderTextColor={PH} placeholder={tr.notePh} value={note} onChangeText={editNote} />
            <Text style={{ fontSize: 12, fontWeight: "700", color: C.inkSoft }}>{tr.chipDate}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {([["today", tr.dateToday], ["yesterday", tr.dateYesterday], ["other", tr.dateOther]] as const).map(([key, label]) => (
                <Pressable key={key} onPress={() => editDateMode(key)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: dateMode === key ? (txType === "income" ? C.forestDeep : C.forest) : C.sand }}>
                  <Text style={{ color: dateMode === key ? "#fff" : C.ink, fontSize: 13 }}>{label}</Text>
                </Pressable>
              ))}
            </View>
            {dateMode === "other" && (
              <TextInput style={s.input} placeholderTextColor={PH} placeholder={tr.dateOtherHint} value={otherDate} onChangeText={editOtherDate} autoCapitalize="none" />
            )}
            <Text style={{ fontSize: 12, fontWeight: "700", color: C.inkSoft }}>{tr.chipCategory}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {typeCategories.map((c) => (
                <Pressable key={c} onPress={() => { setCategory(c); setForceNext(false); setErr(null); }} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: category === c ? (txType === "income" ? C.forestDeep : C.forest) : C.sand }}>
                  <Text style={{ color: category === c ? "#fff" : C.ink, fontSize: 13 }}>{cap(c)}</Text>
                </Pressable>
              ))}
            </View>
            {txType === "expense" && plans.length > 0 && (
              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: "700", color: C.inkSoft }}>{tr.forPlan}</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  <Pressable onPress={() => { setPlanId(null); setForceNext(false); setErr(null); }} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: planId === null ? C.forest : C.sand }}>
                    <Text style={{ color: planId === null ? "#fff" : C.ink, fontSize: 13 }}>{tr.notForPlan}</Text>
                  </Pressable>
                  {plans.map((p) => (
                    <Pressable key={p.id} onPress={() => { setPlanId(p.id); setForceNext(false); setErr(null); }} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: planId === p.id ? C.forest : C.sand }}>
                      <Text numberOfLines={1} style={{ color: planId === p.id ? "#fff" : C.ink, fontSize: 13 }}>{p.name}</Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={{ fontSize: 11, color: C.inkSoft }}>{tr.forPlanHint}</Text>
              </View>
            )}
            {err && errAt === "add" && <Text style={{ color: C.risk, fontSize: 13 }}>{err}</Text>}
            {txType === "income" ? (
              <Pressable onPress={add} disabled={saving || !(num(amount) > 0)} style={({ pressed }) => [s.btn, { backgroundColor: C.forestDeep, opacity: saving || !(num(amount) > 0) ? 0.5 : pressed ? 0.85 : 1 }]}>
                <Text style={{ color: "#fff", fontWeight: "600", fontSize: 15 }}>{saving ? tr.savingBtn : forceNext ? tr.saveAnyway : tr.addIncome}</Text>
              </Pressable>
            ) : (
              <Button title={saving ? tr.savingBtn : forceNext ? tr.saveAnyway : tr.addBtn} onPress={add} disabled={saving || !(num(amount) > 0)} />
            )}
          </View>
        </View>
      </Modal>

      <Modal transparent animationType="slide" visible={editingTx !== null} onRequestClose={() => setEditingTx(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
          <Pressable style={{ flex: 1 }} onPress={() => setEditingTx(null)} accessibilityLabel={tr.cancelBtn} />
          <View style={{ backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 17, fontWeight: "800", color: C.ink }}>{tr.editRecord}</Text>
              <Pressable
                onPress={() => setEditingTx(null)}
                accessibilityLabel={tr.cancelBtn}
                hitSlop={10}
                style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: C.page }}
              >
                <Icon name="close" color={C.inkSoft} size={16} />
              </Pressable>
            </View>
            {editingTx && (
              <>
                <View style={{ flexDirection: "row", height: 38, padding: 4, gap: 4, borderRadius: 19, ...glass }}>
                  {([["expense", tr.typeExpense], ["income", tr.typeIncome]] as const).map(([key, label]) => {
                    const selected = editType === key;
                    return (
                      <Pressable
                        key={key}
                        onPress={() => { setEditType(key); setEditCategory(key === "income" ? "allowance" : "food"); }}
                        accessibilityRole="tab"
                        accessibilityState={{ selected }}
                        style={{ flex: 1, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: selected ? C.night : "transparent" }}
                      >
                        <Text style={{ fontSize: 13, fontWeight: selected ? "700" : "600", color: selected ? "#FFFBF5" : C.inkSoft }}>{label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <TextInput style={s.input} placeholderTextColor={PH} placeholder={tr.amountPh} keyboardType="decimal-pad" value={editAmountStr} onChangeText={setEditAmountStr} />
                <TextInput style={s.input} placeholderTextColor={PH} placeholder={tr.notePh} value={editNoteStr} onChangeText={setEditNoteStr} />
                <TextInput style={s.input} placeholderTextColor={PH} placeholder={tr.dateOtherHint} value={editDate} onChangeText={setEditDate} autoCapitalize="none" />
                <Text style={{ fontSize: 12, fontWeight: "700", color: C.inkSoft }}>{tr.chipCategory}</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {editCategories.map((c) => (
                    <Pressable key={c} onPress={() => setEditCategory(c)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: editCategory === c ? (editType === "income" ? C.forestDeep : C.forest) : C.sand }}>
                      <Text style={{ color: editCategory === c ? "#fff" : C.ink, fontSize: 13 }}>{cap(c)}</Text>
                    </Pressable>
                  ))}
                </View>
                {editType === "expense" && plans.length > 0 && (
                  <View style={{ gap: 6 }}>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: C.inkSoft }}>{tr.forPlan}</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      <Pressable onPress={() => setEditPlanId(null)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: editPlanId === null ? C.forest : C.sand }}>
                        <Text style={{ color: editPlanId === null ? "#fff" : C.ink, fontSize: 13 }}>{tr.notForPlan}</Text>
                      </Pressable>
                      {plans.map((p) => (
                        <Pressable key={p.id} onPress={() => setEditPlanId(p.id)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: editPlanId === p.id ? C.forest : C.sand }}>
                          <Text numberOfLines={1} style={{ color: editPlanId === p.id ? "#fff" : C.ink, fontSize: 13 }}>{p.name}</Text>
                        </Pressable>
                      ))}
                    </View>
                    <Text style={{ fontSize: 11, color: C.inkSoft }}>{tr.forPlanHint}</Text>
                  </View>
                )}
                {editErr && <Text style={{ color: C.risk, fontSize: 13 }}>{editErr}</Text>}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr.saveChanges}
                  onPress={() => void saveEdit()}
                  disabled={editSaving || !(num(editAmountStr) > 0)}
                  style={({ pressed }) => [s.btn, { backgroundColor: C.forestDeep, opacity: editSaving || !(num(editAmountStr) > 0) ? 0.5 : pressed ? 0.85 : 1 }]}
                >
                  <Text style={{ color: "#fff", fontWeight: "600", fontSize: 15 }}>{editSaving ? tr.savingBtn : tr.saveChanges}</Text>
                </Pressable>
                <Pressable onPress={() => setEditingTx(null)} hitSlop={10} style={{ alignItems: "center", paddingVertical: 6 }} accessibilityLabel={tr.cancelBtn}>
                  <Text style={{ color: C.inkSoft, fontWeight: "700", fontSize: 14 }}>{tr.cancelBtn}</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    const t = editingTx;
                    if (!t) return;
                    Alert.alert(
                      tr.deleteRecordTitle,
                      tr.deleteRecordBody(t.note ?? t.category, rm(t.amount), fmtDay(t.occurred_on)),
                      [
                        { text: tr.cancelBtn, style: "cancel" },
                        { text: tr.deleteBtn, style: "destructive", onPress: () => { setEditingTx(null); void remove(t.id); } },
                      ],
                    );
                  }}
                  hitSlop={10}
                  style={{ alignItems: "center", paddingVertical: 6 }}
                  accessibilityLabel={`${tr.deleteBtn} ${editingTx.note ?? editingTx.category}`}
                >
                  <Text style={{ color: C.risk, fontWeight: "700", fontSize: 14 }}>{tr.deleteBtn}</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
