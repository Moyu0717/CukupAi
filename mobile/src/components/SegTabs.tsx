import { Pressable, StyleSheet, Text, View } from "react-native";
import { C, glass } from "@/lib/theme";

export function SegTabs<T extends string>({ tabs, value, onChange }: { tabs: { key: T; label: string }[]; value: T; onChange: (k: T) => void }) {
  return (
    <View style={{ flexDirection: "row", height: 46, padding: 4, gap: 4, borderRadius: 23, ...glass }}>
      {tabs.map((t) => {
        const selected = t.key === value;
        return (
          <Pressable
            key={t.key}
            onPress={() => onChange(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.tab, selected && { backgroundColor: C.night }]}
          >
            <Text style={{ fontSize: 13, fontWeight: selected ? "700" : "600", color: selected ? "#FFFBF5" : C.inkSoft }}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { flex: 1, borderRadius: 19, alignItems: "center", justifyContent: "center" },
});
