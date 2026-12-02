"use client";

import { useEffect, useState } from "react";
import type { BuddyLook } from "@/components/BuddyAvatar";

export type BuddyPersona = "gentle" | "cheeky" | "coach";

export interface BuddySettings {
  name: string;
  look: BuddyLook;
  persona: BuddyPersona;
}

export const DEFAULT_BUDDY: BuddySettings = { name: "Mochi", look: "cat", persona: "cheeky" };

export const PERSONAS: { id: BuddyPersona; label: string; hint: string }[] = [
  { id: "gentle", label: "Gentle bestie", hint: "Warm, never judges" },
  { id: "cheeky", label: "Cheeky friend", hint: "Teases you, keeps it real" },
  { id: "coach", label: "Strict coach", hint: "Short, firm, gets results" },
];

export function personaLine(persona: BuddyPersona, left: number): string {
  const x = left.toFixed(2);
  if (persona === "gentle") return `Take it slow. RM${x} still gets you a proper meal today.`;
  if (persona === "coach") return `RM${x}. Essentials only today.`;
  return `RM${x} left and you're eyeing boba again? Bold. I respect it.`;
}

const KEY = "cukup.buddy.v1";
const LOOKS: BuddyLook[] = ["cat", "sprout", "bird"];
const PERSONA_IDS: BuddyPersona[] = ["gentle", "cheeky", "coach"];

function cleanName(raw: unknown): string {
  const name = typeof raw === "string" ? raw.trim().slice(0, 16) : "";
  return name || "Mochi";
}

function cleanSettings(raw: unknown): BuddySettings {
  const s = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    name: cleanName(s.name),
    look: LOOKS.includes(s.look as BuddyLook) ? (s.look as BuddyLook) : DEFAULT_BUDDY.look,
    persona: PERSONA_IDS.includes(s.persona as BuddyPersona)
      ? (s.persona as BuddyPersona)
      : DEFAULT_BUDDY.persona,
  };
}

export function loadBuddy(): BuddySettings {
  try {
    return cleanSettings(JSON.parse(window.localStorage.getItem(KEY) ?? ""));
  } catch {
    return DEFAULT_BUDDY;
  }
}

export function saveBuddy(s: BuddySettings): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cleanSettings(s)));
    window.dispatchEvent(new Event("cukup-buddy-change"));
  } catch {
    // localStorage can throw in private mode; settings just won't persist.
  }
}

export function useBuddy(): [BuddySettings, (s: BuddySettings) => void] {
  const [settings, setSettings] = useState<BuddySettings>(DEFAULT_BUDDY);

  useEffect(() => {
    const reload = () => setSettings(loadBuddy());
    reload();
    window.addEventListener("cukup-buddy-change", reload);
    return () => window.removeEventListener("cukup-buddy-change", reload);
  }, []);

  const save = (s: BuddySettings) => {
    saveBuddy(s);
    setSettings(loadBuddy());
  };

  return [settings, save];
}
