import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useRef, useState } from "react";
import { Animated, Dimensions, PanResponder, StyleSheet, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { useT } from "@/lib/i18n";
import { BuddyAvatar } from "@/components/BuddyAvatar";
import { useBuddy } from "@/lib/buddy";
import { C, shadowLift } from "@/lib/theme";

const SIZE = 64;
const EDGE = 12;
const POS_KEY = "buddy:pos";
const HINT_KEY = "buddy:hintSeen";

const clampY = (y: number) => {
  const { height } = Dimensions.get("window");
  return Math.min(Math.max(y, 80), height - 220);
};

const edgeX = (side: "left" | "right") => {
  const { width } = Dimensions.get("window");
  return side === "left" ? EDGE : width - SIZE - EDGE;
};

export function FloatingBuddy() {
  const { buddy } = useBuddy();
  const router = useRouter();
  const tr = useT();
  const pathname = usePathname();
  const { width, height } = Dimensions.get("window");

  const pos = useRef(new Animated.ValueXY({ x: edgeX("right"), y: height - 260 })).current;
  const start = useRef({ x: edgeX("right"), y: height - 260 });
  const cur = useRef(start.current);
  const moved = useRef(false);
  const [side, setSide] = useState<"left" | "right">("right");
  const [hint, setHint] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(POS_KEY)
      .then((v) => {
        if (!v) return;
        const p = JSON.parse(v) as { side?: "left" | "right"; y?: number };
        if (p.side !== "left" && p.side !== "right") return;
        setSide(p.side);
        const nx = edgeX(p.side);
        const ny = clampY(typeof p.y === "number" ? p.y : height - 260);
        pos.setValue({ x: nx, y: ny });
        cur.current = { x: nx, y: ny };
      })
      .catch(() => {});
    AsyncStorage.getItem(HINT_KEY)
      .then((v) => {
        if (v !== "1") setHint(true);
      })
      .catch(() => {});
  }, [pos, height]);

  const dismissHint = () => {
    setHint(false);
    AsyncStorage.setItem(HINT_KEY, "1").catch(() => {});
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        start.current = { x: cur.current.x, y: cur.current.y };
        moved.current = false;
      },
      onPanResponderMove: (_e, g) => {
        if (Math.abs(g.dx) + Math.abs(g.dy) > 6) {
          moved.current = true;
        }
        pos.setValue({ x: start.current.x + g.dx, y: start.current.y + g.dy });
        cur.current = { x: start.current.x + g.dx, y: start.current.y + g.dy };
      },
      onPanResponderRelease: (_e, g) => {
        if (!moved.current) {
          dismissHint();
          router.push("/milo");
          return;
        }
        const nextSide: "left" | "right" = start.current.x + g.dx + SIZE / 2 < width / 2 ? "left" : "right";
        const target = { x: edgeX(nextSide), y: clampY(start.current.y + g.dy) };
        setSide(nextSide);
        cur.current = target;
        Animated.spring(pos, { toValue: target, useNativeDriver: false, friction: 7 }).start();
        dismissHint();
        AsyncStorage.setItem(POS_KEY, JSON.stringify({ side: nextSide, y: target.y })).catch(() => {});
      },
    }),
  ).current;

  if (pathname.endsWith("/milo")) return null;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        transform: pos.getTranslateTransform(),
        zIndex: 50,
        elevation: 10,
      }}
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${buddy.name}, your buddy. Tap to talk.`}
    >
      {hint && (
        <View
          style={[
            styles.hint,
            shadowLift,
            side === "right" ? { right: 0 } : { left: 0 },
          ]}
        >
          <Text style={styles.hintText}>{tr.buddyFirstHint(buddy.name)}</Text>
        </View>
      )}
      <BuddyAvatar look={buddy.look} size={SIZE} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hint: {
    position: "absolute",
    bottom: 70,
    width: 170,
    padding: 10,
    borderRadius: 16,
    backgroundColor: C.card,
  },
  hintText: { fontSize: 12, fontWeight: "600", color: C.ink },
});
