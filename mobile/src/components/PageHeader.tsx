import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { C } from "@/lib/theme";

export function PageHeader({ title, subtitle, image }: { title: string; subtitle?: string; image: number }) {
  return (
    <View style={{ height: 200, position: "relative", marginHorizontal: -20, marginBottom: -8 }}>
      <Image source={image} contentFit="cover" style={{ position: "absolute", right: -30, top: 10, width: 270, height: 190, opacity: 0.95 }} />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="g" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={C.page} stopOpacity="1" />
            <Stop offset="0.45" stopColor={C.page} stopOpacity="0.85" />
            <Stop offset="1" stopColor={C.page} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#g)" />
      </Svg>
      <Svg width="100%" height="60" style={{ position: "absolute", bottom: 0 }}>
        <Defs>
          <LinearGradient id="gb" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={C.page} stopOpacity="0" />
            <Stop offset="1" stopColor={C.page} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#gb)" />
      </Svg>
      <View style={{ position: "absolute", top: 24, left: 20, width: 200 }}>
        <Text style={{ fontSize: 30, fontWeight: "800", color: C.ink, letterSpacing: -0.5 }}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: 13, lineHeight: 19, color: C.inkSoft, marginTop: 4 }}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}
