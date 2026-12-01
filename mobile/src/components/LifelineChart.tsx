import { View } from "react-native";
import Svg, { Line, Polyline } from "react-native-svg";
import type { LifelineDay } from "@/lib/cukup-api";
import { C } from "@/lib/theme";

/** Balance per day until next income; dashed line = emergency reserve / zero. */
export function LifelineChart({ days, compare, height = 120, reserve = 0 }: { days: LifelineDay[]; compare?: LifelineDay[]; height?: number; reserve?: number }) {
  const all = [...days, ...(compare ?? [])].map((d) => d.balance);
  const max = Math.max(...all, reserve, 1);
  const min = Math.min(...all, 0);
  const w = 300;
  const x = (i: number) => (i / Math.max(1, days.length - 1)) * w;
  const y = (v: number) => height - ((v - min) / (max - min || 1)) * height;
  const pts = (ds: LifelineDay[]) => ds.map((d, i) => `${x(i)},${y(d.balance)}`).join(" ");
  return (
    <View>
      <Svg width="100%" height={height} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none">
        <Line x1={0} x2={w} y1={y(reserve)} y2={y(reserve)} stroke={C.risk} strokeDasharray="4 4" strokeWidth={1} />
        {compare && <Polyline points={pts(compare)} fill="none" stroke={C.warn} strokeWidth={2} strokeDasharray="6 4" />}
        <Polyline points={pts(days)} fill="none" stroke={C.forest} strokeWidth={2.5} />
      </Svg>
    </View>
  );
}
