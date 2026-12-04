import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { CAL_MONTHS, MonthCalendar, calLocale } from "@/components/MonthCalendar";
import { Button, PH, s } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";

// "2026-12-08" → "8 December 2026" (local date, no UTC shift), month name in the app language.
const pretty = (iso: string, locale: "en" | "ms" | "zh") => `${Number(iso.slice(8, 10))} ${CAL_MONTHS[locale][Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

export function DateField({ value, onChange, placeholder, minDate, error }: { value: string | null; onChange: (iso: string | null) => void; placeholder: string; minDate?: string; error?: boolean }) {
  const t = useT();
  const { state } = useSession();
  const locale = calLocale(state?.profile.language);
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[s.input, error && { borderColor: C.risk }]}>
        <Text style={{ fontSize: 16, color: value ? C.ink : PH }}>{value ? pretty(value, locale) : placeholder}</Text>
      </Pressable>
      <Modal transparent animationType="slide" visible={open} onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
          <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} accessibilityLabel={t.cancelBtn} />
          <View style={{ backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 }}>
            <MonthCalendar
              value={value}
              minDate={minDate}
              locale={locale}
              onSelect={(iso) => {
                onChange(iso);
                setOpen(false);
              }}
            />
            <Button title={t.clearBtn} variant="ghost" onPress={() => { onChange(null); setOpen(false); }} />
          </View>
        </View>
      </Modal>
    </>
  );
}
