import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BuddyAvatar, type BuddyLook } from "@/components/BuddyAvatar";
import { Label, PH } from "@/components/ui";
import { useBuddy, type BuddyPersona, type BuddySettings } from "@/lib/buddy";
import { useSession } from "@/lib/session";
import { useT } from "@/lib/i18n";
import { C, glass, rm } from "@/lib/theme";

const LOOKS: { key: BuddyLook; label: (tr: ReturnType<typeof useT>) => string }[] = [
  { key: "cat", label: (tr) => tr.lookCat },
  { key: "sprout", label: (tr) => tr.lookSprout },
  { key: "bird", label: (tr) => tr.lookBird },
];

const PERSONAS: { key: BuddyPersona; title: (tr: ReturnType<typeof useT>) => string; hint: (tr: ReturnType<typeof useT>) => string }[] = [
  { key: "gentle", title: (tr) => tr.personaGentle, hint: (tr) => tr.personaGentleHint },
  { key: "cheeky", title: (tr) => tr.personaCheeky, hint: (tr) => tr.personaCheekyHint },
  { key: "coach", title: (tr) => tr.personaCoach, hint: (tr) => tr.personaCoachHint },
];

export default function BuddyScreen() {
  const tr = useT();
  const { buddy, setBuddy } = useBuddy();
  const { state } = useSession();
  const [draft, setDraft] = useState<BuddySettings>(buddy);
  const [synced, setSynced] = useState(false);

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  useEffect(() => {
    if (!synced) {
      setDraft(buddy);
      setSynced(true);
    }
  }, [buddy, synced]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.page }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Pressable
            onPress={leave}
            accessibilityLabel={tr.back}
            accessibilityRole="button"
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ fontSize: 24, color: C.ink }}>‹</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 22, fontWeight: "800", color: C.ink }}>{tr.yourBuddy}</Text>
            <Text style={{ fontSize: 13, color: C.inkSoft }}>{tr.buddyHint}</Text>
          </View>
        </View>

        <View style={{ height: 214, borderRadius: 28, backgroundColor: C.leaf, alignItems: "center", justifyContent: "flex-end", paddingBottom: 18 }}>
          <View style={{ position: "absolute", top: 16, left: 16, right: 16, ...glass, borderRadius: 16, padding: 12 }}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: C.ink }}>
              {state ? tr.personaLine(draft.persona, rm(state.today_budget.left)) : "…"}
            </Text>
            <Text style={{ fontSize: 11, color: C.inkSoft }}>— {draft.name}</Text>
          </View>
          <BuddyAvatar look={draft.look} size={118} />
        </View>

        <View style={{ gap: 6 }}>
          <Label>{tr.buddyName}</Label>
          <TextInput
            value={draft.name}
            onChangeText={(name) => setDraft({ ...draft, name })}
            style={{ height: 48, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 14, fontSize: 15, color: C.ink }}
            placeholderTextColor={PH}
            maxLength={16}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Label>{tr.buddyLook}</Label>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {LOOKS.map((l) => {
              const selected = draft.look === l.key;
              return (
                <Pressable
                  key={l.key}
                  onPress={() => setDraft({ ...draft, look: l.key })}
                  style={{ flex: 1, height: 92, borderRadius: 18, backgroundColor: C.card, borderWidth: 2, borderColor: selected ? C.ink : "transparent", alignItems: "center", justifyContent: "center", gap: 6 }}
                  accessibilityState={{ selected }}
                >
                  <BuddyAvatar look={l.key} size={52} />
                  <Text style={{ fontSize: 12, fontWeight: "600", color: C.inkSoft }}>{l.label(tr)}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Label>{tr.buddyPersonality}</Label>
          {PERSONAS.map((p) => {
            const selected = draft.persona === p.key;
            return (
              <Pressable
                key={p.key}
                onPress={() => setDraft({ ...draft, persona: p.key })}
                style={{ minHeight: 52, borderRadius: 16, padding: 12, backgroundColor: C.card, borderWidth: 2, borderColor: selected ? C.ink : "transparent", flexDirection: "row", alignItems: "center", gap: 12 }}
                accessibilityState={{ selected }}
              >
                <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: C.ink, alignItems: "center", justifyContent: "center" }}>
                  {selected && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.ink }} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: C.ink }}>{p.title(tr)}</Text>
                  <Text style={{ fontSize: 12, color: C.inkSoft }}>{p.hint(tr)}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <Pressable
        onPress={() => {
          setBuddy(draft);
          leave();
        }}
        style={{ position: "absolute", left: 20, right: 20, bottom: 24, height: 56, borderRadius: 28, backgroundColor: C.night, alignItems: "center", justifyContent: "center" }}
      >
        <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 15 }}>{`${tr.save} ${draft.name}`}</Text>
      </Pressable>
    </SafeAreaView>
  );
}
