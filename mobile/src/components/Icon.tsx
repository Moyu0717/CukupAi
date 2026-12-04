import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import { C } from "@/lib/theme";

// Minimal stroked line icons (24x24, round caps/joins) so the app UI carries no emoji glyphs.
export type IconName = "close" | "check" | "pencil" | "mic" | "stop" | "gear" | "bag" | "box" | "boxChecked" | "plus" | "chevronLeft" | "chevronRight";

export function Icon({ name, size = 18, color = C.ink, strokeWidth = 2 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const stroke = { stroke: color, strokeWidth, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {name === "close" && (
        <>
          <Line x1="6" y1="6" x2="18" y2="18" {...stroke} />
          <Line x1="18" y1="6" x2="6" y2="18" {...stroke} />
        </>
      )}
      {name === "check" && <Path d="M5 12.5 L9.5 17 L19 7" {...stroke} />}
      {name === "pencil" && (
        <Path d="M4 20 L4.9 16.5 L16.7 4.7 a1.6 1.6 0 0 1 2.3 0 l0.3 0.3 a1.6 1.6 0 0 1 0 2.3 L7.5 19.1 L4 20 Z" {...stroke} />
      )}
      {name === "mic" && (
        <>
          <Rect x="9" y="3" width="6" height="11" rx="3" {...stroke} />
          <Path d="M5 11 a7 7 0 0 0 14 0 M12 18 L12 21 M8.5 21 L15.5 21" {...stroke} />
        </>
      )}
      {name === "stop" && <Rect x="6" y="6" width="12" height="12" rx="2.5" fill={color} />}
      {name === "gear" && (
        <>
          <Circle cx="12" cy="12" r="3.2" {...stroke} />
          <Path d="M12 2.5 L12 5 M12 19 L12 21.5 M2.5 12 L5 12 M19 12 L21.5 12 M5.3 5.3 L7 7 M18.7 5.3 L16.9 7 M5.3 18.7 L7 16.9 M18.7 18.7 L16.9 16.9" {...stroke} />
        </>
      )}
      {name === "bag" && (
        <>
          <Path d="M5 8.5 L6.3 20 a1.4 1.4 0 0 0 1.4 1.3 h8.6 a1.4 1.4 0 0 0 1.4 -1.3 L19 8.5 Z" {...stroke} />
          <Path d="M8.5 10.5 L8.5 7 a3.5 3.5 0 0 1 7 0 L15.5 10.5" {...stroke} />
        </>
      )}
      {name === "box" && <Rect x="5" y="5" width="14" height="14" rx="3" {...stroke} />}
      {name === "boxChecked" && (
        <>
          <Rect x="5" y="5" width="14" height="14" rx="3" {...stroke} />
          <Path d="M9 12.2 L11.2 14.4 L15.2 9.6" {...stroke} />
        </>
      )}
      {name === "plus" && <Path d="M12 5 L12 19 M5 12 L19 12" {...stroke} />}
      {name === "chevronLeft" && <Path d="M14.5 5.5 L8 12 L14.5 18.5" {...stroke} />}
      {name === "chevronRight" && <Path d="M9.5 5.5 L16 12 L9.5 18.5" {...stroke} />}
    </Svg>
  );
}
