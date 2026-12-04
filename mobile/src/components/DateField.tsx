import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { MonthCalendar } from "@/components/MonthCalendar";
import { Button, PH, s } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-12-08" → "8 Dec 2026" (local date, no UTC shift).
const pretty = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

export function DateField({ value, onChange, placeholder, minDate, error }: { value: string | null; onChange: (iso: string | null) => void; placeholder: string; minDate?: string; error?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[s.input, error && { borderColor: C.risk }]}>
        <Text style={{ fontSize: 16, color: value ? C.ink : PH }}>{value ? pretty(value) : placeholder}</Text>
      </Pressable>
      <Modal transparent animationType="slide" visible={open} onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
          <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} accessibilityLabel={t.cancelBtn} />
          <View style={{ backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 }}>
            <MonthCalendar
              value={value}
              minDate={minDate}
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
