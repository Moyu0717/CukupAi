import React from "react";
import { Circle, Ellipse, G, Path, Svg } from "react-native-svg";

export type BuddyLook = "cat" | "sprout" | "bird";

export function BuddyAvatar({
  look,
  size = 64,
  listening = false,
}: {
  look: BuddyLook;
  size?: number;
  listening?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="-8 -8 116 116">
      {listening && (
        <G>
          <Circle
            cx={50}
            cy={58}
            r={47}
            fill="none"
            stroke="#5C7550"
            strokeOpacity={0.28}
            strokeWidth={2.5}
          />
          <Circle
            cx={50}
            cy={58}
            r={55}
            fill="none"
            stroke="#5C7550"
            strokeOpacity={0.14}
            strokeWidth={2.5}
          />
        </G>
      )}

      <Ellipse cx={50} cy={94} rx={24} ry={4} fill="#3C321E" fillOpacity={0.14} />

      {look === "cat" && (
        <G>
          <Path d="M22 46 L25 18 L44 34 Z" fill="#F1D6B0" />
          <Path d="M78 46 L75 18 L56 34 Z" fill="#F1D6B0" />
          <Path d="M27 38 L28 25 L37 33 Z" fill="#EFB7A2" />
          <Path d="M73 38 L72 25 L63 33 Z" fill="#EFB7A2" />
          <Ellipse cx={50} cy={60} rx={35} ry={31} fill="#F6E3C6" />
          <Ellipse cx={50} cy={72} rx={16} ry={11} fill="#FBF1E1" />
          <Path
            d="M45 67 Q47.5 70.5 50 67 Q52.5 70.5 55 67"
            fill="none"
            stroke="#22271F"
            strokeWidth={1.8}
            strokeLinecap="round"
          />
          <Path
            d="M20 62 L31 63 M20 68 L31 66 M80 62 L69 63 M80 68 L69 66"
            fill="none"
            stroke="#B89A72"
            strokeWidth={1.4}
            strokeLinecap="round"
          />
        </G>
      )}

      {look === "sprout" && (
        <G>
          <Path
            d="M50 34 L50 22"
            fill="none"
            stroke="#6F8B5E"
            strokeWidth={3}
            strokeLinecap="round"
          />
          <Ellipse
            cx={40}
            cy={20}
            rx={11}
            ry={6}
            rotation={-25}
            origin="40, 20"
            fill="#8FB074"
          />
          <Ellipse
            cx={60}
            cy={18}
            rx={12}
            ry={6.5}
            rotation={20}
            origin="60, 18"
            fill="#A8C68C"
          />
          <Ellipse cx={50} cy={62} rx={35} ry={30} fill="#D3E3BD" />
          <Ellipse cx={50} cy={74} rx={18} ry={9} fill="#E4EED6" />
          <Path
            d="M45 68 Q50 73 55 68"
            fill="none"
            stroke="#22271F"
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </G>
      )}

      {look === "bird" && (
        <G>
          <Path
            d="M44 32 Q46 20 52 24 Q54 16 60 22"
            fill="none"
            stroke="#E0A93E"
            strokeWidth={3.5}
            strokeLinecap="round"
          />
          <Ellipse cx={50} cy={61} rx={34} ry={31} fill="#F5D27A" />
          <Ellipse
            cx={78}
            cy={64}
            rx={9}
            ry={14}
            rotation={-18}
            origin="78, 64"
            fill="#E8BC57"
          />
          <Ellipse cx={50} cy={74} rx={17} ry={10} fill="#FAE6B0" />
          <Path d="M45 66 L55 66 L50 72 Z" fill="#E38B3F" />
        </G>
      )}

      <G>
        <Circle cx={37} cy={58} r={4} fill="#22271F" />
        <Circle cx={63} cy={58} r={4} fill="#22271F" />
        <Circle cx={38.4} cy={56.6} r={1.3} fill="#FFFFFF" />
        <Circle cx={64.4} cy={56.6} r={1.3} fill="#FFFFFF" />
        <Ellipse cx={29} cy={67} rx={5.5} ry={3.4} fill="#F0A98F" fillOpacity={0.65} />
        <Ellipse cx={71} cy={67} rx={5.5} ry={3.4} fill="#F0A98F" fillOpacity={0.65} />
      </G>
    </Svg>
  );
}
