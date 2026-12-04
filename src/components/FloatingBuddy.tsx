"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useBuddy } from "@/lib/buddy";
import { BuddyAvatar } from "@/components/BuddyAvatar";

const SIZE = 64;
const MARGIN = 12;
const POS_KEY = "cukup.buddy.pos";
const HINT_KEY = "cukup.buddy.hintSeen";
const HIDDEN_PATHS = ["/", "/welcome", "/signin", "/reset-password", "/onboarding", "/milo", "/chat", "/buddy", "/settings"];

type Side = "left" | "right";

interface Pos {
  side: Side;
  y: number;
  // explicit x for the computed default spot; dragged positions use side
  x?: number;
}

interface DragState {
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  dragX: number;
  dragY: number;
  moved: boolean;
}

function clampY(y: number): number {
  const min = 72;
  const max = window.innerHeight - 160;
  return Math.min(Math.max(y, min), max);
}

function columnBounds(): { left: number; right: number } {
  const colWidth = Math.min(window.innerWidth, 430);
  const left = (window.innerWidth - colWidth) / 2;
  return { left, right: left + colWidth };
}

function xForSide(side: Side): number {
  const bounds = columnBounds();
  return side === "left" ? bounds.left + MARGIN : bounds.right - SIZE - MARGIN;
}

// Default spot for first-time visitors (nothing saved yet): on wide screens the
// buddy sits just outside the right edge of the centred content column so it
// never covers row buttons; on narrow screens it tucks into the bottom-right
// corner just above the bottom navigation bar.
function defaultPos(): Pos {
  if (window.innerWidth > 640) {
    const bounds = columnBounds();
    return { side: "right", y: clampY(window.innerHeight - 200), x: bounds.right + MARGIN };
  }
  return { side: "right", y: clampY(window.innerHeight - SIZE - 76) };
}

function loadPos(): Pos {
  try {
    const raw = JSON.parse(window.localStorage.getItem(POS_KEY) ?? "");
    if (raw && typeof raw.y === "number") {
      const side = raw?.side === "left" ? "left" : "right";
      return { side, y: clampY(raw.y) };
    }
    return defaultPos();
  } catch {
    return defaultPos();
  }
}

function savePos(pos: Pos): void {
  try {
    window.localStorage.setItem(POS_KEY, JSON.stringify(pos));
  } catch {
    // localStorage can throw in private mode; position just won't persist.
  }
}

export function FloatingBuddy() {
  const pathname = usePathname();
  const router = useRouter();
  const [settings] = useBuddy();
  const [ready, setReady] = useState(false);
  const [pos, setPos] = useState<Pos>({ side: "right", y: 0 });
  const [drag, setDrag] = useState<DragState | null>(null);
  const [hint, setHint] = useState(false);
  const dragRef = useRef<DragState | null>(null);

  useEffect(() => {
    setPos(loadPos());
    try {
      setHint(window.localStorage.getItem(HINT_KEY) !== "1");
    } catch {
      setHint(true);
    }
    setReady(true);
    const onResize = () => setPos((p) => ({ ...p, y: clampY(p.y) }));
    window.addEventListener("resize", onResize);
    const dismiss = () => {
      setHint(false);
      try {
        window.localStorage.setItem(HINT_KEY, "1");
      } catch {
        // ignore
      }
    };
    const timer = window.setTimeout(dismiss, 6000);
    document.addEventListener("pointerdown", dismiss);
    return () => {
      window.removeEventListener("resize", onResize);
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", dismiss);
    };
  }, []);

  const dismissHint = () => {
    setHint(false);
    try {
      window.localStorage.setItem(HINT_KEY, "1");
    } catch {
      // ignore
    }
  };

  if (!ready || HIDDEN_PATHS.includes(pathname)) return null;

  const dragging = drag !== null;
  const x = dragging ? drag.dragX : pos.x ?? xForSide(pos.side);
  const y = dragging ? drag.dragY : pos.y;

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const startX = xForSide(pos.side);
    const startY = pos.y;
    const d: DragState = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX,
      startY,
      dragX: startX,
      dragY: startY,
      moved: false,
    };
    dragRef.current = d;
    setDrag(d);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startClientX;
    const dy = e.clientY - d.startClientY;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) <= 6) return;
    d.moved = true;
    d.dragX = Math.min(
      Math.max(d.startX + dx, columnBounds().left),
      columnBounds().right - SIZE
    );
    d.dragY = clampY(d.startY + dy);
    setDrag({ ...d });
  };

  const finishDrag = () => {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!d) return;
    if (!d.moved) {
      dismissHint();
      router.push("/chat");
      return;
    }
    const bounds = columnBounds();
    const side: Side = d.dragX + SIZE / 2 < (bounds.left + bounds.right) / 2 ? "left" : "right";
    const next: Pos = { side, y: d.dragY };
    setPos(next);
    savePos(next);
    dismissHint();
  };

  return (
    <button
      type="button"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      aria-label={`${settings.name}, your buddy. Tap to talk.`}
      className="fixed z-40"
      style={{
        left: x,
        top: y,
        width: SIZE,
        height: SIZE,
        padding: 0,
        background: "none",
        border: "none",
        touchAction: "none",
        cursor: dragging ? "grabbing" : "grab",
        transition: dragging
          ? "none"
          : "left .28s cubic-bezier(.2,.8,.2,1), top .28s cubic-bezier(.2,.8,.2,1)",
      }}
    >
      {hint && (
        <div
          className="pointer-events-none absolute rounded-2xl bg-card p-3 text-[12px] font-semibold shadow-lift"
          style={{ bottom: 72, width: 170, [pos.side === "right" ? "right" : "left"]: 0 }}
        >
          Hi, I&apos;m {settings.name}! Tap me to talk, or drag me anywhere.
        </div>
      )}
      <BuddyAvatar look={settings.look} size={SIZE} label={settings.name} />
    </button>
  );
}
