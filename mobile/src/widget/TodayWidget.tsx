import { FlexWidget, TextWidget } from "react-native-android-widget";
import type { TodayBudget } from "@/lib/cukup-api";

// Home-screen widget: today's money left. Plain RN-like JSX rendered natively by react-native-android-widget.
const STATUS = { ok: "#6F8B5E", tight: "#D9A441", over: "#C8553D" } as const;

export function TodayWidget({ t }: { t?: TodayBudget | null }) {
  const color = t ? STATUS[t.status] : "#8A8075";
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{ height: "match_parent", width: "match_parent", backgroundColor: "#F8F1E5", borderRadius: 20, padding: 14, justifyContent: "center" }}
    >
      <TextWidget text="CukupAI · today" style={{ fontSize: 12, color: "#8A8075" }} />
      <TextWidget text={t ? `RM${t.left.toFixed(2)}` : "Open the app"} style={{ fontSize: 28, fontWeight: "700", color }} />
      <TextWidget
        text={t ? `of RM${t.allowance.toFixed(2)} · ${t.days_to_income}d to money in` : "to load your budget"}
        style={{ fontSize: 12, color: "#4A4038" }}
      />
    </FlexWidget>
  );
}
