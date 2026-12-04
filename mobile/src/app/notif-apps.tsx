import { Stack } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { FlatList, Image, ActivityIndicator, Switch, Text, TextInput, View } from "react-native";
import { getInstalledApps, hasInstalledAppsModule, type InstalledApp } from "../../modules/installed-apps";
import { Body, Card, PH, Screen, s } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { DEFAULT_FINANCE_APPS, getReadApps, looksLikeFinanceApp, recentNotifications, setReadApps } from "@/lib/notification-listener";
import { C } from "@/lib/theme";

// The user picks which apps' notifications CukupAI reads (whitelist).
// Apps already in the read set come first; every switch saves immediately.
export default function NotifApps() {
  const tr = useT();
  const [query, setQuery] = useState("");
  const [installed, setInstalled] = useState<InstalledApp[] | null>(null);
  const [read, setRead] = useState<Set<string> | null>(null);
  const [seen, setSeen] = useState<string[]>([]);

  useEffect(() => {
    void getInstalledApps().then((apps) => {
      setInstalled(apps);
      // Pre-tick every finance-looking app the phone really has (GX Bank, AEON...) on first
      // run; setReadApps marks the list as edited so the keyword fallback stops widening it.
      void getReadApps().then((pkgs) => {
        const next = new Set(pkgs);
        for (const a of apps) {
          if (!next.has(a.packageName) && looksLikeFinanceApp(a.packageName, a.label)) next.add(a.packageName);
        }
        setRead(next);
        void setReadApps([...next]);
      });
    });
    void getReadApps().then((pkgs) => setRead(new Set(pkgs)));
    void recentNotifications().then((r) => {
      // newest last: walk backwards so the most recent "not in list" wins per package
      const apps: string[] = [];
      for (const e of [...r].reverse()) {
        if (e.result === "not in list" && !apps.includes(e.app)) apps.push(e.app);
      }
      setSeen(apps);
    });
  }, []);

  async function toggle(pkg: string, on: boolean) {
    if (!read) return;
    const next = new Set(read);
    if (on) next.add(pkg);
    else next.delete(pkg);
    setRead(next);
    await setReadApps([...next]);
  }

  // One row per app: everything the native module found, plus anything already
  // in the read set or "recently seen with an amount" that the list doesn't cover
  // (no native module, or an app that was since uninstalled).
  // When the module works, saved apps that are NOT on this phone are hidden —
  // they'd show as bare package names with no icon. They stay in the read list
  // (setReadApps), so the listener keeps reading them.
  const rows = useMemo<InstalledApp[] | null>(() => {
    if (!read) return null;
    const apps = installed ?? [];
    const byPackage = new Map(apps.map((a) => [a.packageName, a]));
    if (!hasInstalledAppsModule()) {
      for (const pkg of read) if (!byPackage.has(pkg)) byPackage.set(pkg, { packageName: pkg, label: pkg, icon: "" });
    }
    for (const pkg of seen) if (!byPackage.has(pkg)) byPackage.set(pkg, { packageName: pkg, label: pkg, icon: "" });
    const q = query.trim().toLowerCase();
    const matched = [...byPackage.values()].filter(
      (a) => !q || a.label.toLowerCase().includes(q) || a.packageName.toLowerCase().includes(q),
    );
    return matched
      .sort((a, b) => a.label.localeCompare(b.label))
      .sort((a, b) => Number(read!.has(b.packageName)) - Number(read!.has(a.packageName)));
  }, [installed, read, seen, query]);

  const loading = !read || !rows;
  if (loading)
    return (
      <Screen scroll={false}>
        <Stack.Screen options={{ title: tr.readApps }} />
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12 }}>
          <ActivityIndicator size="large" color={C.forest} />
          <Text style={{ fontSize: 14, color: C.inkSoft }}>{tr.loading}</Text>
        </View>
      </Screen>
    );

  return (
    <Screen scroll={false}>
      <Stack.Screen options={{ title: tr.readApps }} />
      <View style={{ flex: 1, padding: 20, paddingBottom: 40, gap: 14 }}>
        <TextInput style={s.input} placeholderTextColor={PH} placeholder={tr.searchApps} value={query} onChangeText={setQuery} />
        {!hasInstalledAppsModule() && (
          <Card>
            <Body soft>{tr.appsNeedUpdate}</Body>
          </Card>
        )}
        <FlatList
          data={rows}
          keyExtractor={(a) => a.packageName}
          style={{ flex: 1 }}
          contentContainerStyle={{ gap: 8 }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
          const on = read.has(item.packageName);
          return (
            <Card>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                {item.icon ? (
                  <Image source={{ uri: `data:image/png;base64,${item.icon}` }} style={{ width: 40, height: 40, borderRadius: 8 }} />
                ) : (
                  <View style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: C.sand }} />
                )}
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: C.ink }} numberOfLines={1}>
                    {item.label}
                  </Text>
                  <Text style={{ fontSize: 11, color: C.inkSoft }} numberOfLines={1}>
                    {item.packageName}
                  </Text>
                </View>
                <Switch
                  value={on}
                  onValueChange={(v) => void toggle(item.packageName, v)}
                  trackColor={{ true: C.sage }}
                  thumbColor={on ? C.forest : undefined}
                />
              </View>
            </Card>
          );
        }}
        />
        {seen.length > 0 && (
          <Card>
            <Text style={{ fontSize: 12, fontWeight: "600", color: C.inkSoft }}>{tr.recentlyWithAmount}</Text>
            {seen.map((p) => (
              <Text key={p} style={{ fontSize: 11, color: C.inkSoft }} numberOfLines={1}>
                {p}
              </Text>
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}
