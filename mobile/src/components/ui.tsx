import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useT } from "@/lib/i18n";
import { C, shadow } from "@/lib/theme";

// Android ignores the platform placeholder color unless it is set explicitly.
export const PH = C.inkSoft + "99";

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.cream }} edges={["top"]}>
      {scroll ? <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 14 }} keyboardShouldPersistTaps="handled">{children}</ScrollView> : children}
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

type Tone = "sage" | "warn" | "risk" | "muted";
const tones: Record<Tone, [string, string]> = {
  sage: [C.sageSoft, C.forest], warn: [C.warnBg, C.warn], risk: [C.riskBg, C.risk], muted: [C.sand, C.inkSoft],
};

export function Pill({ children, tone = "sage" }: { children: ReactNode; tone?: Tone }) {
  const [bg, fg] = tones[tone];
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: "600" }}>{children}</Text>
    </View>
  );
}

export function Button({ title, onPress, variant = "primary", disabled }: { title: string; onPress: () => void; variant?: "primary" | "ghost" | "danger"; disabled?: boolean }) {
  const bg = variant === "primary" ? C.forest : variant === "danger" ? C.riskBg : "transparent";
  const fg = variant === "primary" ? "#fff" : variant === "danger" ? C.risk : C.forest;
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, variant === "ghost" && { borderWidth: 1, borderColor: C.line }]}>
      <Text style={{ color: fg, fontWeight: "600", fontSize: 15 }}>{title}</Text>
    </Pressable>
  );
}

export function ProgressBar({ value, tone = "sage" }: { value: number; tone?: Tone }) {
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: C.sand, overflow: "hidden" }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: "100%", backgroundColor: tones[tone][1] }} />
    </View>
  );
}

export const H1 = ({ children }: { children: ReactNode }) => <Text style={s.h1}>{children}</Text>;
export const Label = ({ children }: { children: ReactNode }) => <Text style={s.label}>{children}</Text>;
export const Body = ({ children, soft }: { children: ReactNode; soft?: boolean }) => <Text style={[s.body, soft && { color: C.inkSoft }]}>{children}</Text>;

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.cream, gap: 10 }}>
      <ActivityIndicator color={C.forest} />
      <Text style={{ color: C.inkSoft }}>{label}</Text>
    </View>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const tr = useT();
  return (
    <Card style={{ backgroundColor: C.riskBg }}>
      <Text style={{ color: C.risk }}>{message}</Text>
      {onRetry && <Button title={tr.tryAgain} variant="ghost" onPress={onRetry} />}
    </Card>
  );
}

export const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 8, ...shadow },
  pill: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  btn: { borderRadius: 14, paddingVertical: 13, paddingHorizontal: 18, minWidth: 52, alignItems: "center" },
  h1: { fontSize: 24, fontWeight: "700", color: C.ink },
  label: { fontSize: 12, color: C.inkSoft, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 },
  body: { fontSize: 15, color: C.ink, lineHeight: 21 },
  input: { backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, fontSize: 16, color: C.ink },
});
