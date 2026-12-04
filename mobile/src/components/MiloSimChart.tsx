import { Text, View } from "react-native";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";
import type { LifelineDay } from "@/lib/cukup-api";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";

// Two-line chart under a Milo what-if reply: baseline balance vs with-purchase
// balance, same data the web renders as a chart. The lowest point of the
// with-purchase line is labelled.
export function MiloSimChart({ baseline, simulated }: { baseline: LifelineDay[]; simulated: LifelineDay[] }) {
  const tr = useT();
  const height = 140;
  const all = [...baseline, ...simulated].map((d) => d.balance);
  const max = Math.max(...all, 1);
  const min = Math.min(...all, 0);
  const w = 300;
  const x = (i: number) => (i / Math.max(1, baseline.length - 1)) * w;
  const y = (v: number) => height - ((v - min) / (max - min || 1)) * height;
  const pts = (ds: LifelineDay[]) => ds.map((d, i) => `${x(i)},${y(d.balance)}`).join(" ");
  const lowIdx = simulated.reduce((best, d, i) => (d.balance < simulated[best].balance ? i : best), 0);
  const low = simulated[lowIdx];
  const label = tr.lowestAmt(`RM${Math.round(low.balance)}`);
  const labelX = Math.min(Math.max(x(lowIdx), 30), w - 30);
  return (
    <View style={{ width: "100%", marginTop: 8 }}>
      <Svg width="100%" height={height} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none">
        <Line x1={0} x2={w} y1={y(0)} y2={y(0)} stroke={C.line} strokeDasharray="4 4" strokeWidth={1} />
        <Polyline points={pts(baseline)} fill="none" stroke={C.sage} strokeWidth={2} />
        <Polyline points={pts(simulated)} fill="none" stroke={C.amber} strokeWidth={2} strokeDasharray="6 4" />
        <Circle cx={x(lowIdx)} cy={y(low.balance)} r={3} fill={C.amber} />
        <SvgText x={labelX} y={Math.max(10, y(low.balance) - 6)} fontSize={10} fontWeight="600" fill={C.amber} textAnchor="middle">
          {label}
        </SvgText>
      </Svg>
    </View>
  );
}
