import { Image } from "expo-image";
import { useId } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { C } from "@/lib/theme";

export function FadedImage({ source, style, fade = 0.45 }: { source: number; style: ViewStyle; fade?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <View style={[style, { overflow: "hidden" }]}>
      <Image source={source} contentFit="cover" style={StyleSheet.absoluteFill} />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
            <Stop offset="0" stopColor={C.page} stopOpacity="0" />
            <Stop offset={String(fade)} stopColor={C.page} stopOpacity="0" />
            <Stop offset="0.82" stopColor={C.page} stopOpacity="0.75" />
            <Stop offset="1" stopColor={C.page} stopOpacity="1" />
          </RadialGradient>
        </Defs>
        <Rect x="-1" y="-1" width="102%" height="102%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
