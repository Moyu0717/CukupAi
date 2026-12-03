import Svg, { Path, Rect } from "react-native-svg";

export function TabIcon({ name, color }: { name: "home" | "planner" | "whatif" | "records"; color: string }) {
  const common = { stroke: color, strokeWidth: 1.8, fill: "none" as const, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      {name === "home" && <Path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" {...common} />}
      {name === "planner" && (
        <>
          <Rect x={3} y={5} width={18} height={16} rx={3} {...common} />
          <Path d="M3 10h18M8 3v4M16 3v4" {...common} />
        </>
      )}
      {name === "whatif" && <Path d="M12 21V11M12 11 6 5M12 11l6-6M6 5v4M6 5h4M18 5v4M18 5h-4" {...common} />}
      {name === "records" && (
        <>
          <Path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" {...common} />
          <Path d="M9 8h6M9 12h6" {...common} />
        </>
      )}
    </Svg>
  );
}
