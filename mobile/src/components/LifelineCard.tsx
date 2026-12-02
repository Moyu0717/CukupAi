import { Text, View } from "react-native";
import Svg, { Circle, G, Line, Path, Polyline, Text as SvgText } from "react-native-svg";
import type { LifelineDay } from "@/lib/cukup-api";
import { useT } from "@/lib/i18n";
import { C, fmtDay, shadow } from "@/lib/theme";

function Label(props: { x: number; y: number; fontSize: number; fontWeight: string; fill: string; textAnchor?: "start" | "middle" | "end"; children: string }) {
  const halo = { x: props.x, y: props.y, fontSize: props.fontSize, fontWeight: props.fontWeight, textAnchor: props.textAnchor, fill: "#FFFBF5", stroke: "#FFFBF5", strokeWidth: 3, strokeLinejoin: "round" } as const;
  return (
    <G>
      <SvgText {...halo}>{props.children}</SvgText>
      <SvgText {...halo} stroke={undefined} fill={props.fill}>{props.children}</SvgText>
    </G>
  );
}

/** Balance day by day until next income, with on-chart labels. */
export function LifelineCard({
  days,
  events,
  incomeDate,
  incomeAmount,
}: {
  days: LifelineDay[];
  events: { name: string; date: string; budget: number }[];
  incomeDate: string | null;
  incomeAmount: number | null;
}) {
  const tr = useT();
  const n = days.length;

  if (n < 2) {
    return (
      <View style={{ backgroundColor: C.card, borderRadius: 24, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, ...shadow }}>
        <Text style={{ fontSize: 14.5, fontWeight: "800", color: C.ink }}>{tr.lifeline}</Text>
        <Text style={{ fontSize: 11, color: C.inkSoft, marginTop: 1 }}>{tr.lifelineSub}</Text>
        <Text style={{ fontSize: 12, color: C.inkSoft }}>—</Text>
      </View>
    );
  }

  const balances = days.map((d) => d.balance);
  const lo = Math.min(0, ...balances);
  const hi = Math.max(...balances, 1);
  const min = Math.min(...balances);
  const minDate = days[balances.indexOf(min)].date;
  const x = (i: number) => 4 + i * (314 / (n - 1));
  const y = (b: number) => 94 - ((b - lo) / (hi - lo || 1)) * 76;
  const pts = days.map((d, i) => [x(i), y(d.balance)] as const);
  const area = `M${pts.map(([px, py]) => `${px} ${py}`).join(" L")} L${x(n - 1)} 94 L4 94 Z`;
  const inDays = (date: string) => days.some((d) => d.date === date);
  const dayIndex = (date: string) => days.findIndex((d) => d.date === date);

  const ev = events
    .filter((e) => inDays(e.date))
    .sort((a, b) => b.budget - a.budget)[0];
  const evIdx = ev ? dayIndex(ev.date) : -1;

  const incIdx = incomeDate && inDays(incomeDate) ? dayIndex(incomeDate) : -1;
  const incAfter = incomeDate !== null && incomeAmount !== null && incomeDate > days[n - 1].date;

  const money = (v: number) => (v < 0 ? "−RM" : "RM") + Math.abs(v).toFixed(0);

  const a11y = `${tr.lifeline}: ${money(balances[0])} → ${money(balances[n - 1])}. ${tr.lowestPoint} ${money(min)} ${fmtDay(minDate)}.`;

  return (
    <View
      accessible
      accessibilityLabel={a11y}
      style={{ backgroundColor: C.card, borderRadius: 24, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, ...shadow }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
        <View>
          <Text style={{ fontSize: 14.5, fontWeight: "800", color: C.ink }}>{tr.lifeline}</Text>
          <Text style={{ fontSize: 11, color: C.inkSoft, marginTop: 1 }}>{tr.lifelineSub}</Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ fontSize: 10.5, color: C.inkSoft }}>{tr.lowestPoint}</Text>
          <Text style={{ fontSize: 15, fontWeight: "800", color: C.warn }}>
            {money(min)} · {fmtDay(minDate)}
          </Text>
        </View>
      </View>

      <Svg width="100%" height={104} viewBox="0 0 326 104">
        <Path d="M4 94 H322" stroke="#E8DECF" strokeWidth={1} />
        <Path d={area} fill={C.leaf} fillOpacity={0.7} />
        <Polyline points={pts.map(([px, py]) => `${px},${py}`).join(" ")} fill="none" stroke={C.forestDeep} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
        {lo < 0 && <Line x1={4} x2={322} y1={y(0)} y2={y(0)} stroke={C.risk} strokeWidth={1} strokeDasharray="4 4" />}

        {ev && (
          <>
            <Circle cx={pts[evIdx][0]} cy={pts[evIdx][1]} r={4.5} fill="#FFFBF5" stroke={C.warn} strokeWidth={2} />
            <Label x={Math.min(266, Math.max(60, pts[evIdx][0]))} y={Math.max(11, pts[evIdx][1] - 13)} fontSize={10.5} fontWeight="700" fill={C.warn} textAnchor="middle">
              {`${ev.name} −RM${ev.budget.toFixed(0)}`}
            </Label>
          </>
        )}

        {incIdx >= 0 && incomeAmount !== null && (
          <>
            <Circle cx={pts[incIdx][0]} cy={pts[incIdx][1]} r={4.5} fill={C.forestDeep} />
            <Label x={pts[incIdx][0]} y={Math.max(11, pts[incIdx][1] - 12)} fontSize={10.5} fontWeight="700" fill={C.forestDeep} textAnchor={pts[incIdx][0] > 163 ? "end" : "start"}>
              {`+RM${incomeAmount} ${tr.allowanceWord}`}
            </Label>
          </>
        )}
        {incAfter && (
          <Label x={318} y={10} fontSize={10.5} fontWeight="700" fill={C.forestDeep} textAnchor="end">
            {`+RM${incomeAmount} ${tr.allowanceWord}`}
          </Label>
        )}

        <Circle cx={pts[0][0]} cy={pts[0][1]} r={5} fill={C.ink} stroke="#FFFBF5" strokeWidth={2} />
        <Circle cx={pts[balances.indexOf(min)][0]} cy={pts[balances.indexOf(min)][1]} r={5} fill={C.amber} stroke="#FFFBF5" strokeWidth={2} />
        <Label x={pts[0][0] + 8} y={Math.max(11, pts[0][1] - 10)} fontSize={10.5} fontWeight="700" fill={C.ink}>
          {`${money(balances[0])} ${tr.now}`}
        </Label>
      </Svg>

      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
        <Text style={{ fontSize: 10.5, color: C.ink, fontWeight: "700" }}>{tr.today}</Text>
        <Text style={{ fontSize: 10.5, color: C.inkSoft }}>{fmtDay(days[Math.floor((n - 1) / 2)].date)}</Text>
        <Text style={{ fontSize: 10.5, color: C.inkSoft }}>{fmtDay(days[n - 1].date)}</Text>
      </View>
    </View>
  );
}
