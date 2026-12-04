import { FlexWidget, TextWidget } from "react-native-android-widget";
import type { WidgetData } from "@/lib/today-cache";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "YYYY-MM-DD" -> "31 Dec", using UTC math so the date is never shifted by the
// device timezone.
function dMon(date: string | null): string {
  if (!date) return "";
  const [, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

// 4x1 home-screen widget: money left today, days to allowance, and a bar of how
// much of the current balance survives to the lowest point before allowance.
// Plain RN-like JSX rendered natively by react-native-android-widget.
export function LifelineBarWidget({ d }: { d?: WidgetData | null }) {
  if (!d) {
    return (
      <FlexWidget
        clickAction="OPEN_APP"
        style={{
          height: "match_parent",
          width: "match_parent",
          backgroundColor: "#F8F1E5",
          borderRadius: 22,
          paddingHorizontal: 16,
          paddingVertical: 12,
          flexDirection: "column",
          justifyContent: "center",
          flexGap: 8,
        }}
      >
        <TextWidget text="Open CukupAI to see your lifeline" style={{ fontSize: 13, color: "#5E6158" }} />
      </FlexWidget>
    );
  }

  const ms = d.ms;
  const over = d.spent > d.allowance;
  const fill = d.shortfallDate ? 1 : d.now > 0 ? Math.min(1, Math.max(0, d.low / d.now)) : 0;
  const barColor = d.shortfallDate ? "#C8553D" : d.status === "tight" ? "#D9A441" : "#6F8B5E";
  const gap = d.shortfallDate ? "#7E2A1C" : "#D9822B";

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: "match_parent",
        width: "match_parent",
        backgroundColor: "#F8F1E5",
        borderRadius: 22,
        paddingHorizontal: 16,
        paddingVertical: 12,
        flexDirection: "column",
        justifyContent: "center",
        flexGap: 8,
      }}
    >
      <FlexWidget style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "match_parent" }}>
        <FlexWidget style={{ flexDirection: "row", alignItems: "flex-end" }}>
          {over ? (
            <TextWidget
              text={`${ms ? "Lebih RM" : "Over by RM"}${(d.spent - d.allowance).toFixed(2)}`}
              style={{ fontSize: 20, fontWeight: "700", color: "#B84235" }}
            />
          ) : (
            <TextWidget text={`RM${d.left.toFixed(2)}`} style={{ fontSize: 20, fontWeight: "700", color: "#2B2E27" }} />
          )}
          <TextWidget text={over ? (ms ? " hari ini" : " today") : ms ? " baki hari ini" : " left today"} style={{ fontSize: 12, color: "#5E6158" }} />
        </FlexWidget>
        {d.daysToIncome !== null && (
          <TextWidget
            text={`${d.daysToIncome} ${ms ? "hari lagi sebelum elaun" : "days to allowance"}`}
            style={{ fontSize: 12, fontWeight: "700", color: "#4F6B42" }}
          />
        )}
      </FlexWidget>

      <FlexWidget style={{ flexDirection: "row", height: 14, width: "match_parent", alignItems: "center" }}>
        <FlexWidget style={{ flex: Math.max(1, Math.round(fill * 100)), height: 10, borderRadius: 5, backgroundColor: barColor }} />
        <FlexWidget style={{ width: 4, height: 16, borderRadius: 2, backgroundColor: gap }} />
        <FlexWidget style={{ flex: Math.max(1, Math.round((1 - fill) * 100)), height: 10, borderRadius: 5, backgroundColor: "#E7DECF" }} />
      </FlexWidget>

      <FlexWidget style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "match_parent" }}>
        <TextWidget text={`${ms ? "Sekarang" : "Now"} RM${Math.round(d.now)}`} style={{ fontSize: 11, color: "#5E6158" }} />
        {d.shortfallDate ? (
          <TextWidget
            text={`${ms ? "Habis pada" : "Runs out"} ${dMon(d.shortfallDate)}`}
            style={{ fontSize: 11, fontWeight: "700", color: "#B84235" }}
          />
        ) : (
          <TextWidget
            text={`${ms ? "Terendah" : "Lowest"} RM${Math.round(d.low)} · ${dMon(d.lowDate)}`}
            style={{ fontSize: 11, fontWeight: "700", color: "#A45A12" }}
          />
        )}
      </FlexWidget>
    </FlexWidget>
  );
}
