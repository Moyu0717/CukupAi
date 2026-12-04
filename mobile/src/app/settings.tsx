import * as Notifications from "expo-notifications";
import { router, Stack, useFocusEffect } from "expo-router";
import { useEffect, useState } from "react";
import { AppState, Linking, Switch, View, Pressable, Text, TextInput, Alert } from "react-native";
import { Body, Button, Card, Label, PH, Screen, s } from "@/components/ui";
import { BuddyAvatar } from "@/components/BuddyAvatar";
import { Icon } from "@/components/Icon";
import { DateField } from "@/components/DateField";
import { useBuddy } from "@/lib/buddy";
import { useSession } from "@/lib/session";
import { getSetting, setSetting } from "@/lib/settings";
import { api, supabase } from "@/lib/supabase";
import { LANGS, useT } from "@/lib/i18n";
import { C, rm } from "@/lib/theme";
import { DEFAULT_FINANCE_APPS, getReadApps, listenerStatus, openListenerSettings, recentNotifications, type RecentEntry } from "@/lib/notification-listener";
import { clearTodayNotification, updateTodayNotification } from "@/lib/today-notification";
import { clearToday } from "@/lib/today-cache";
import { refreshWidget } from "@/widget/handler";

// same list and look as onboarding
const STATES: [string, string][] = [
  ["JHR", "Johor"], ["KDH", "Kedah"], ["KTN", "Kelantan"], ["KUL", "Kuala Lumpur"], ["LBN", "Labuan"], ["MLK", "Melaka"],
  ["NSN", "Negeri Sembilan"], ["PHG", "Pahang"], ["PNG", "Penang"], ["PRK", "Perak"], ["PLS", "Perlis"], ["PJY", "Putrajaya"],
  ["SBH", "Sabah"], ["SWK", "Sarawak"], ["SGR", "Selangor"], ["TRG", "Terengganu"],
];

function Section({ title, summary, open, onToggle, children }: { title: string; summary?: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <Card>
      <Pressable onPress={onToggle} style={{ flexDirection: "row", alignItems: "center", gap: 8 }} accessibilityRole="button">
        <Text style={{ flex: 1, fontSize: 15, fontWeight: "700", color: C.ink }}>{title}</Text>
        <Text style={{ flexShrink: 1, fontSize: 13, color: C.inkSoft }} numberOfLines={1}>{summary}</Text>
        <Text style={{ fontSize: 18, color: C.inkSoft, transform: [{ rotate: open ? "90deg" : "0deg" }] }}>›</Text>
      </Pressable>
      {open && <View style={{ gap: 8 }}>{children}</View>}
    </Card>
  );
}

export default function Settings() {
  const { session, state, setState, reset } = useSession();
  const { buddy } = useBuddy();
  const tr = useT();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [ongoing, setOngoing] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [access, setAccess] = useState<"unknown" | "authorized" | "denied">("unknown");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const p = state?.profile;
  const [money, setMoney] = useState({ balance: "", daily: "", date: null as string | null, income: "", cadence: "monthly" as "monthly" | "semester" });
  const [moneyDirty, setMoneyDirty] = useState(false); // true while the user has unsaved edits
  const editMoney = (v: Partial<typeof money>) => { setMoney((m) => ({ ...m, ...v })); setMoneyDirty(true); };
  const [savingMoney, setSavingMoney] = useState(false);
  const [moneyMsg, setMoneyMsg] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [readCount, setReadCount] = useState<number | null>(null);
  const loadRecent = () => void recentNotifications().then(setRecent);

  // pre-fill (and re-sync) the form whenever the server profile changes —
  // but never while the user has unsaved edits in it
  useEffect(() => {
    if (!p || moneyDirty) return;
    setMoney({
      balance: String(p.balance),
      daily: String(p.daily_essential),
      date: p.next_income_date,
      income: p.next_income === null || p.next_income === undefined ? "" : String(p.next_income),
      cadence: p.income_cadence === "semester" ? "semester" : "monthly",
    });
  }, [p?.balance, p?.daily_essential, p?.next_income_date, p?.next_income, p?.income_cadence, moneyDirty]);

  // notification-listener access can only change in Android's settings app, so re-check on return
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        void listenerStatus().then(setAccess);
        loadRecent(); // headless-task log may have grown while the app was backgrounded
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (openKey === "notif") loadRecent();
  }, [openKey]);

  // refresh on focus so the "Apps to read" count is right after editing it on the notif-apps screen
  useFocusEffect(() => {
    void getReadApps().then((pkgs) => setReadCount(pkgs.length));
  });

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
      // drop the in-memory AppState first so Back on Home can't show deleted data
      reset();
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
    setSavingMoney(true);
    setMoneyMsg(null);
    try {
      const updates: Parameters<typeof api.updateProfile>[0] = {};
      if (money.balance.trim() && balance !== p.balance) updates.balance = balance;
      if (money.daily.trim() && daily !== p.daily_essential) updates.daily_essential = daily;
      if ((money.date ?? null) !== (p.next_income_date ?? null)) updates.next_income_date = money.date;
      if (money.income.trim() && income !== (p.next_income ?? null)) updates.next_income = income;
      else if (!money.income.trim() && p.next_income != null) updates.next_income = null;
      if (money.cadence !== p.income_cadence) updates.income_cadence = money.cadence;
      let result = Object.keys(updates).length ? await api.updateProfile(updates) : await api.state();
      setState(result);
      setMoneyDirty(false);
      setMoneyMsg(tr.saved);
      setTimeout(() => setMoneyMsg(null), 3000);
    } catch (e) {
      setMoneyMsg((e as Error).message || "Could not save. Try again.");
    } finally {
      setSavingMoney(false);
    }
  }

  async function saveState(code: string) {
    if (!p || code === (p.state_code ?? "")) return;
    try {
      setState(await api.updateProfile({ state_code: code }));
    } catch (e) {
      setMsg((e as Error).message || tr.siSomethingWrong);
    }
  }

  async function saveLanguage(lang: string) {
    if (!p || lang === p.language) return;
    try {
      setState(await api.updateProfile({ language: lang }));
    } catch (e) {
      setMsg((e as Error).message || tr.siSomethingWrong);
    }
  }

  async function toggleOngoing(v: boolean) {
    setOngoing(v);
    await setSetting("ongoingNotification", v);
    if (!v) return clearTodayNotification();
    const p = await Notifications.requestPermissionsAsync();
    if (p.granted) await updateTodayNotification(state?.today_budget);
    else if (p.canAskAgain === false) Linking.openSettings();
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

  const toggleSection = (key: string) => setOpenKey(openKey === key ? null : key);

  return (
    <Screen>
      <Stack.Screen options={{ title: tr.settingsTitle }} />
      {p && (
        <Section title={tr.myMoney} summary={rm(p.balance)} open={openKey === "money"} onToggle={() => toggleSection("money")}>
          <View>
            <Label>{tr.balanceNow}</Label>
            <TextInput
              style={s.input}
              keyboardType="decimal-pad"
              placeholderTextColor={PH}
              value={money.balance}
              onChangeText={(v) => editMoney({ balance: v })}
            />
          </View>
          <View>
            <Label>{tr.dailyUsual}</Label>
            <TextInput
              style={s.input}
              keyboardType="decimal-pad"
              placeholderTextColor={PH}
              value={money.daily}
              onChangeText={(v) => editMoney({ daily: v })}
            />
          </View>
          <View>
            <Label>{tr.nextIncomeDate}</Label>
            <DateField value={money.date} onChange={(iso) => editMoney({ date: iso })} placeholder={tr.datePh} />
          </View>
          <View>
            <Label>{tr.nextIncomeAmount}</Label>
            <TextInput
              style={s.input}
              keyboardType="decimal-pad"
              placeholderTextColor={PH}
              value={money.income}
              onChangeText={(v) => editMoney({ income: v })}
            />
          </View>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {(([["monthly", tr.incomeMonthly], ["semester", tr.incomeSemester]] as const).map(([k, name]) => (
              <Pressable key={k} onPress={() => editMoney({ cadence: k })} style={{ flex: 1, padding: 8, borderRadius: 12, alignItems: "center", backgroundColor: money.cadence === k ? C.forest : C.sand }}>
                <Text style={{ color: money.cadence === k ? "#fff" : C.ink, fontSize: 13 }}>{name}</Text>
              </Pressable>
            )))}
          </View>
          {moneyMsg && <Body soft>{moneyMsg}</Body>}
          <Button title={tr.saveChanges} onPress={saveMoney} disabled={savingMoney} />
        </Section>
      )}
      {p && (
        <Section
          title={tr.region}
          summary={p.state_code ? (STATES.find(([c]) => c === p.state_code)?.[1] ?? tr.notSet) : tr.notSet}
          open={openKey === "region"}
          onToggle={() => toggleSection("region")}
        >
          <Body soft>{tr.stateHintShort}</Body>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {STATES.map(([code, name]) => (
              <Pressable key={code} onPress={() => saveState(code)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: (p.state_code ?? "") === code ? C.forest : C.sand }}>
                <Text style={{ color: (p.state_code ?? "") === code ? "#fff" : C.ink, fontSize: 13 }}>{name}</Text>
              </Pressable>
            ))}
          </View>
        </Section>
      )}
      {p && (
        <Section title={tr.language} summary={LANGS.find(([k]) => k === p.language)?.[1] ?? LANGS[0][1]} open={openKey === "lang"} onToggle={() => toggleSection("lang")}>
          {LANGS.map(([k, name]) => (
            <Pressable key={k} onPress={() => saveLanguage(k)} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4 }}>
              <Text style={{ flex: 1, fontSize: 15, color: C.ink }}>{name}</Text>
              {p.language === k && <Icon name="check" color={C.forest} />}
            </Pressable>
          ))}
        </Section>
      )}
      <Section title={tr.notifications} open={openKey === "notif"} onToggle={() => toggleSection("notif")}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Body>{tr.showOnLock}</Body>
          </View>
          <Switch value={ongoing} onValueChange={toggleOngoing} trackColor={{ true: C.sage }} thumbColor={ongoing ? C.forest : undefined} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Body>{tr.readBank}</Body>
          </View>
          <Switch value={access === "authorized"} onValueChange={openListenerSettings} trackColor={{ true: C.sage }} thumbColor={access === "authorized" ? C.forest : undefined} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Body>{tr.autoRecord}</Body>
          </View>
          <Switch
            value={p?.auto_record_notifications ?? false}
            onValueChange={async (v) => {
              try {
                setState(await api.updateProfile({ auto_record_notifications: v }));
              } catch (e) {
                setMsg((e as Error).message || tr.siSomethingWrong);
              }
            }}
            trackColor={{ true: C.sage }}
            thumbColor={(p?.auto_record_notifications ?? false) ? C.forest : undefined}
          />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Body>{tr.readApps}</Body>
          </View>
          <Pressable onPress={() => router.push("/notif-apps")} style={{ flexDirection: "row", alignItems: "center", gap: 4 }} accessibilityRole="button">
            <Text style={{ fontSize: 13, color: C.inkSoft }}>{readCount ?? DEFAULT_FINANCE_APPS.length}</Text>
            <Text style={{ fontSize: 18, color: C.inkSoft }}>›</Text>
          </Pressable>
        </View>
        <Button title={simulating ? tr.sending : tr.simulateBank} variant="ghost" onPress={simulate} disabled={simulating} />
        {msg && <Body soft>{msg}</Body>}
        <View style={{ gap: 2, marginTop: 4 }}>
          <Text style={{ fontSize: 11, fontWeight: "700", color: C.inkSoft }}>{tr.recentSeen}</Text>
          {recent.length === 0 ? (
            <Text style={{ fontSize: 11, color: C.inkSoft }}>{tr.nothingSeen}</Text>
          ) : (
            recent.map((e, i) => (
              <Text key={i} style={{ fontSize: 11, color: C.inkSoft }} numberOfLines={1}>
                {new Date(e.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })}  {e.app}  {e.result}
              </Text>
            ))
          )}
        </View>
      </Section>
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
