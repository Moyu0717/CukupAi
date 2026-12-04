import * as Notifications from "expo-notifications";
import { router, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { Switch, View, Pressable, Text, TextInput, Alert } from "react-native";
import { Body, Button, Card, Label, PH, Screen, s } from "@/components/ui";
import { BuddyAvatar } from "@/components/BuddyAvatar";
import { useBuddy } from "@/lib/buddy";
import { useSession } from "@/lib/session";
import { getSetting, setSetting } from "@/lib/settings";
import { api, supabase } from "@/lib/supabase";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";
import { listenerStatus, openListenerSettings } from "@/lib/notification-listener";
import { clearTodayNotification, updateTodayNotification } from "@/lib/today-notification";
import { clearToday } from "@/lib/today-cache";
import { refreshWidget } from "@/widget/handler";

function Row({ label, hint, value, onChange }: { label: string; hint: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Body>{label}</Body>
        <Body soft>{hint}</Body>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.sage }} thumbColor={value ? C.forest : undefined} />
    </View>
  );
}

// same list and look as onboarding
const STATES: [string, string][] = [
  ["JHR", "Johor"], ["KDH", "Kedah"], ["KTN", "Kelantan"], ["KUL", "Kuala Lumpur"], ["LBN", "Labuan"], ["MLK", "Melaka"],
  ["NSN", "Negeri Sembilan"], ["PHG", "Pahang"], ["PNG", "Penang"], ["PRK", "Perak"], ["PLS", "Perlis"], ["PJY", "Putrajaya"],
  ["SBH", "Sabah"], ["SWK", "Sarawak"], ["SGR", "Selangor"], ["TRG", "Terengganu"],
];

// accepts "YYYY-M-D", "D/M/YYYY", "D-M-YYYY"; returns "YYYY-MM-DD" or null
function toIsoDate(input: string): string | null {
  const p = input.trim().replace(/-/g, "/").split("/").map((x) => x.trim());
  if (p.length !== 3 || p.some((x) => !/^\d{1,4}$/.test(x))) return null;
  const n = p.map(Number);
  let y: number, m: number, d: number;
  if (p[0].length === 4) [y, m, d] = n;
  else if (p[2].length === 4) [d, m, y] = n;
  else return null;
  if (y < 1000 || m < 1 || m > 12 || d < 1) return null;
  const utc = new Date(Date.UTC(y, m - 1, d));
  if (utc.getUTCFullYear() !== y || utc.getUTCMonth() !== m - 1 || utc.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const isoToDisplay = (iso: string | null) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${Number(d)}/${Number(m)}/${y}`;
};

export default function Settings() {
  const { session, state, setState } = useSession();
  const { buddy } = useBuddy();
  const tr = useT();
  const [ongoing, setOngoing] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [access, setAccess] = useState<"unknown" | "authorized" | "denied">("unknown");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const p = state?.profile;
  const [money, setMoney] = useState({ balance: "", daily: "", date: "", income: "", cadence: "monthly" as "monthly" | "semester", stateCode: "MLK" });
  const [savingMoney, setSavingMoney] = useState(false);
  const [moneyMsg, setMoneyMsg] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);

  // pre-fill (and re-sync) the form whenever the server profile changes
  useEffect(() => {
    if (!p) return;
    setMoney({
      balance: String(p.balance),
      daily: String(p.daily_essential),
      date: isoToDisplay(p.next_income_date),
      income: p.next_income === null || p.next_income === undefined ? "" : String(p.next_income),
      cadence: p.income_cadence === "semester" ? "semester" : "monthly",
      stateCode: p.state_code ?? "MLK",
    });
  }, [p?.balance, p?.daily_essential, p?.next_income_date, p?.next_income, p?.income_cadence, p?.state_code]);

  async function onDelete() {
    // irreversible server-side wipe: require a second tap before it happens
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 5000);
      return;
    }
    setDeleting(true);
    try {
      await api.deleteMyData();
      // the widget and lock-screen notification must not keep showing deleted data
      await clearTodayNotification();
      if (session?.user?.id) {
        await clearToday(session.user.id);
        await refreshWidget(undefined, null);
      }
      router.replace("/onboarding");
    } catch (e) {
      setMsg((e as Error).message || "Could not delete your data. Try again.");
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  }
  useEffect(() => {
    getSetting("ongoingNotification").then(setOngoing);
    void listenerStatus().then(setAccess);
  }, []);

  async function saveMoney() {
    if (!p) return;
    const balance = money.balance.trim() ? Number(money.balance.replace(/[\s,]/g, "")) : p.balance;
    const daily = money.daily.trim() ? Number(money.daily.replace(/[\s,]/g, "")) : p.daily_essential;
    const income = money.income.trim() ? Number(money.income.replace(/[\s,]/g, "")) : p.next_income ?? 0;
    if (![balance, daily, income].every((n) => Number.isFinite(n) && n >= 0)) {
      setMoneyMsg(tr.badNumber);
      return;
    }
    const dateErr = money.date.trim() && !toIsoDate(money.date);
    if (dateErr) {
      setMoneyMsg(tr.badDate);
      return;
    }
    setSavingMoney(true);
    setMoneyMsg(null);
    try {
      const updates: Parameters<typeof api.updateProfile>[0] = {};
      if (money.balance.trim() && balance !== p.balance) updates.balance = balance;
      if (money.daily.trim() && daily !== p.daily_essential) updates.daily_essential = daily;
      const iso = money.date.trim() ? toIsoDate(money.date) : null;
      if ((iso ?? null) !== (p.next_income_date ?? null)) updates.next_income_date = iso;
      if (money.income.trim() && income !== (p.next_income ?? null)) updates.next_income = income;
      else if (!money.income.trim() && p.next_income != null) updates.next_income = null;
      if (money.cadence !== p.income_cadence) updates.income_cadence = money.cadence;
      if (money.stateCode !== p.state_code) updates.state_code = money.stateCode;
      let result = Object.keys(updates).length ? await api.updateProfile(updates) : await api.state();
      setState(result);
      setMoneyMsg(tr.saved);
      setTimeout(() => setMoneyMsg(null), 3000);
    } catch (e) {
      setMoneyMsg((e as Error).message || "Could not save. Try again.");
    } finally {
      setSavingMoney(false);
    }
  }

  async function toggleOngoing(v: boolean) {
    setOngoing(v);
    await setSetting("ongoingNotification", v);
    if (!v) return clearTodayNotification();
    const p = await Notifications.requestPermissionsAsync();
    if (p.granted) await updateTodayNotification(state?.today_budget);
  }

  async function simulate() {
    setSimulating(true);
    try {
      const r = await api.simulateNotification(Math.floor(Math.random() * 4));
      setMsg(r.status === "proposed" ? tr.bankArrived : `Notification ${r.status}`);
      setState(await api.state());
    } catch (e) {
      setMsg((e as Error).message || "Could not simulate. Try again.");
    } finally {
      setSimulating(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: tr.settingsTitle }} />
      {p && (
        <Card>
          <Label>{tr.myMoney}</Label>
          <Label>{tr.balanceNow}</Label>
          <TextInput
            style={s.input}
            keyboardType="decimal-pad"
            placeholderTextColor={PH}
            value={money.balance}
            onChangeText={(v) => setMoney({ ...money, balance: v })}
          />
          <Text style={{ fontSize: 12, color: C.inkSoft }}>{tr.balanceHint}</Text>
          <Label>{tr.dailyUsual}</Label>
          <TextInput
            style={s.input}
            keyboardType="decimal-pad"
            placeholderTextColor={PH}
            value={money.daily}
            onChangeText={(v) => setMoney({ ...money, daily: v })}
          />
          <Label>{tr.nextIncomeDate}</Label>
          <TextInput
            style={s.input}
            keyboardType="default"
            placeholder={tr.datePlaceholder}
            placeholderTextColor={PH}
            value={money.date}
            onChangeText={(v) => setMoney({ ...money, date: v })}
          />
          <Label>{tr.nextIncomeAmount}</Label>
          <TextInput
            style={s.input}
            keyboardType="decimal-pad"
            placeholderTextColor={PH}
            value={money.income}
            onChangeText={(v) => setMoney({ ...money, income: v })}
          />
          <View style={{ flexDirection: "row", gap: 6 }}>
            {([["monthly", tr.incomeMonthly], ["semester", tr.incomeSemester]] as const).map(([k, name]) => (
              <Pressable key={k} onPress={() => setMoney({ ...money, cadence: k })} style={{ flex: 1, padding: 8, borderRadius: 12, alignItems: "center", backgroundColor: money.cadence === k ? C.forest : C.sand }}>
                <Text style={{ color: money.cadence === k ? "#fff" : C.ink, fontSize: 13 }}>{name}</Text>
              </Pressable>
            ))}
          </View>
          <Label>{tr.stateLabel}</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {STATES.map(([code, name]) => (
              <Pressable key={code} onPress={() => setMoney({ ...money, stateCode: code })} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: money.stateCode === code ? C.forest : C.sand }}>
                <Text style={{ color: money.stateCode === code ? "#fff" : C.ink, fontSize: 13 }}>{name}</Text>
              </Pressable>
            ))}
          </View>
          {moneyMsg && <Body soft>{moneyMsg}</Body>}
          <Button title={tr.saveChanges} onPress={saveMoney} disabled={savingMoney} />
        </Card>
      )}
      <Card>
        <Pressable
          onPress={() => router.push("/buddy")}
          style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
        >
          <BuddyAvatar look={buddy.look} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: "700", color: C.ink }}>{tr.yourBuddy}</Text>
            <Text style={{ fontSize: 13, color: C.inkSoft }}>{buddy.name}</Text>
          </View>
          <Text style={{ fontSize: 18, color: C.inkSoft }}>›</Text>
        </Pressable>
        <Label>{tr.todaysBudget}</Label>
        <Row label={tr.showOnLock} hint={tr.showOnLockHint} value={ongoing} onChange={toggleOngoing} />
        <Row
          label={tr.language}
          hint={tr.languageHint}
          value={state?.profile.language === "ms"}
          onChange={async (v) => {
            try {
              setState(await api.updateProfile({ language: v ? "ms" : "mixed" }));
            } catch (e) {
              setMsg((e as Error).message || tr.siSomethingWrong);
            }
          }}
        />
      </Card>
      <Card>
        <Label>{tr.bankTitle}</Label>
        <Row
          label={tr.autoRecord}
          hint={tr.autoRecordHint}
          value={state?.profile.auto_record_notifications ?? false}
          onChange={async (v) => {
            try {
              setState(await api.updateProfile({ auto_record_notifications: v }));
            } catch (e) {
              setMsg((e as Error).message || tr.siSomethingWrong);
            }
          }}
        />
        <Body soft>{access === "authorized" ? tr.accessOn : tr.accessOff}</Body>
        {access !== "authorized" && <Button title={tr.allowAccess} onPress={openListenerSettings} />}
        <Button title={simulating ? tr.sending : tr.simulateBank} variant="ghost" onPress={simulate} disabled={simulating} />
        {msg && <Body soft>{msg}</Body>}
      </Card>
      <Card>
        <Button
          title={tr.signOut}
          variant="ghost"
          onPress={() =>
            Alert.alert(tr.signOutTitle, tr.signOutBody, [
              { text: tr.cancelBtn, style: "cancel" },
              {
                text: tr.signOut,
                style: "destructive",
                onPress: async () => {
                  await clearTodayNotification();
                  await supabase.auth.signOut();
                  router.replace("/signin");
                },
              },
            ])
          }
        />
        <Button
          title={confirmDelete ? tr.deleteAllAgain : tr.deleteAll}
          variant="danger"
          disabled={deleting}
          onPress={onDelete}
        />
        {deleting && <Body soft>{tr.deletingAll}</Body>}
      </Card>
    </Screen>
  );
}
