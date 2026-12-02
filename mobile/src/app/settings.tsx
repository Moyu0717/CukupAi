import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Switch, View, Pressable, Text } from "react-native";
import { Body, Button, Card, Label, Screen } from "@/components/ui";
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

export default function Settings() {
  const { session, state, setState } = useSession();
  const { buddy } = useBuddy();
  const tr = useT();
  const [ongoing, setOngoing] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [access, setAccess] = useState<"unknown" | "authorized" | "denied">("unknown");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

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

  async function toggleOngoing(v: boolean) {
    setOngoing(v);
    await setSetting("ongoingNotification", v);
    if (!v) return clearTodayNotification();
    const p = await Notifications.requestPermissionsAsync();
    if (p.granted) await updateTodayNotification(state?.today_budget);
  }

  async function simulate() {
    const r = await api.simulateNotification(Math.floor(Math.random() * 4));
    setMsg(r.status === "proposed" ? "A bank notification arrived. Check Records to confirm it." : `Notification ${r.status}`);
    setState(await api.state());
  }

  return (
    <Screen>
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
          onChange={async (v) => setState(await api.updateProfile({ language: v ? "ms" : "mixed" }))}
        />
      </Card>
      <Card>
        <Label>Bank & e-wallet notifications (Android)</Label>
        <Row
          label="Record automatically"
          hint="Off = each one waits for you to confirm"
          value={state?.profile.auto_record_notifications ?? false}
          onChange={async (v) => setState(await api.updateProfile({ auto_record_notifications: v }))}
        />
        <Body soft>
          {access === "authorized"
            ? "On: payments from your bank and e-wallet apps are read automatically. Other apps are ignored."
            : "Let CukupAI read payment notifications from your bank and e-wallet apps (only those apps)."}
        </Body>
        {access !== "authorized" && <Button title="Allow notification access" onPress={openListenerSettings} />}
        <Button title="Simulate a bank notification (demo)" variant="ghost" onPress={simulate} />
        {msg && <Body soft>{msg}</Body>}
      </Card>
      <Card>
        <Button title="Sign out" variant="ghost" onPress={async () => { await clearTodayNotification(); await supabase.auth.signOut(); router.replace("/signin"); }} />
        <Button
          title={confirmDelete ? "Tap again to delete everything" : "Delete all my data"}
          variant="danger"
          disabled={deleting}
          onPress={onDelete}
        />
        {deleting && <Body soft>Deleting…</Body>}
      </Card>
    </Screen>
  );
}
