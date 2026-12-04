import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { C } from "@/lib/theme";

// Local (not UTC) date parts, so "YYYY-MM-DD" strings never shift a day.
const ymd = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
// Month arithmetic that wraps: month -1 = December of the previous year.
const shiftMonth = (y: number, m: number, delta: number) => {
  const n = m + delta;
  return { y: y + Math.floor(n / 12), m: ((n % 12) + 12) % 12 };
};
const todayParts = () => {
  const now = new Date();
  return { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
};
export type CalLocale = "en" | "ms" | "zh";
// Month names are shared with DateField's pretty date so both follow the app language.
export const CAL_MONTHS: Record<CalLocale, string[]> = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  ms: ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"],
  zh: ["一月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"],
};
const WEEKDAYS: Record<CalLocale, string[]> = {
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  ms: ["Isn", "Sel", "Rab", "Kha", "Jum", "Sab", "Ahd"],
  zh: ["周一", "周二", "周三", "周四", "周五", "周六", "周日"],
};
// profile.language ("ms" = Malay, "zh" = Chinese) -> calendar locale, English otherwise.
export const calLocale = (lang: string | null | undefined): CalLocale => (lang === "ms" ? "ms" : lang === "zh" ? "zh" : "en");

export function MonthCalendar({ value, onSelect, marks, minDate, locale = "en" }: { value?: string | null; onSelect?: (iso: string) => void; marks?: Record<string, string>; minDate?: string; locale?: CalLocale }) {
  const today = todayParts();
  const todayISO = ymd(today.y, today.m, today.d);
  const [cursor, setCursor] = useState(() => {
    const start = value ?? (minDate && minDate > todayISO ? minDate : todayISO);
    return { y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 };
  });
  useEffect(() => {
    if (value) setCursor({ y: Number(value.slice(0, 4)), m: Number(value.slice(5, 7)) - 1 });
  }, [value]);

  const monthStartDow = (y: number, m: number) => (new Date(y, m, 1).getDay() + 6) % 7; // Monday = 0
  const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
  // The previous month must still hold at least one selectable day.
  const canGoBack = useMemo(() => {
    if (!minDate) return true;
    const prev = shiftMonth(cursor.y, cursor.m, -1);
    return ymd(prev.y, prev.m, daysInMonth(prev.y, prev.m)) >= minDate;
  }, [cursor, minDate]);

  const cells: (string | null)[] = [];
  for (let i = 0; i < monthStartDow(cursor.y, cursor.m); i++) cells.push(null);
  for (let d = 1; d <= daysInMonth(cursor.y, cursor.m); d++) cells.push(ymd(cursor.y, cursor.m, d));

  const shift = (delta: number) => setCursor((c) => shiftMonth(c.y, c.m, delta));

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable onPress={() => shift(-1)} disabled={!canGoBack} hitSlop={10} style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: C.sand, opacity: canGoBack ? 1 : 0.4 }}>
          <Text style={{ fontSize: 18, color: C.ink, fontWeight: "700" }}>‹</Text>
        </Pressable>
        <Text style={{ fontSize: 16, fontWeight: "700", color: C.ink }}>{CAL_MONTHS[locale][cursor.m]} {cursor.y}</Text>
        <Pressable onPress={() => shift(1)} hitSlop={10} style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: C.sand }}>
          <Text style={{ fontSize: 18, color: C.ink, fontWeight: "700" }}>›</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: "row" }}>
        {WEEKDAYS[locale].map((w) => (
          <View key={w} style={{ flex: 1, alignItems: "center", paddingVertical: 4 }}>
            <Text style={{ fontSize: 11, color: C.inkSoft, fontWeight: "600" }}>{w}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {cells.map((iso, i) => {
          if (!iso) return <View key={`e${i}`} style={{ width: `${100 / 7}%`, height: 44 }} />;
          const disabled = !!minDate && iso < minDate;
          const selected = iso === value;
          const isToday = iso === todayISO;
          const dot = marks?.[iso];
          return (
            <Pressable
              key={iso}
              onPress={() => !disabled && onSelect?.(iso)}
              disabled={disabled}
              style={{ width: `${100 / 7}%`, height: 44, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.3 : 1 }}
            >
              <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: selected ? C.forest : "transparent", borderWidth: isToday ? 1.5 : 0, borderColor: C.forest }}>
                <Text style={{ fontSize: 14, color: selected ? "#fff" : C.ink, fontWeight: selected ? "700" : "400" }}>{Number(iso.slice(8, 10))}</Text>
              </View>
              {dot ? <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: dot, marginTop: 1 }} /> : <View style={{ height: 6 }} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
