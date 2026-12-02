import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import type { BuddyLook } from "@/components/BuddyAvatar";

export type BuddyPersona = "gentle" | "cheeky" | "coach";
export interface BuddySettings {
  name: string;
  look: BuddyLook;
  persona: BuddyPersona;
}

export const DEFAULT_BUDDY: BuddySettings = { name: "Mochi", look: "cat", persona: "cheeky" };

const KEY = "buddy:v1";
const LOOKS: BuddyLook[] = ["cat", "sprout", "bird"];
const PERSONAS: BuddyPersona[] = ["gentle", "cheeky", "coach"];

function normalize(raw: unknown): BuddySettings {
  const r = (raw ?? {}) as Partial<BuddySettings>;
  const name = typeof r.name === "string" ? r.name.trim().slice(0, 16) : "";
  return {
    name: name.length > 0 ? name : DEFAULT_BUDDY.name,
    look: LOOKS.includes(r.look as BuddyLook) ? (r.look as BuddyLook) : DEFAULT_BUDDY.look,
    persona: PERSONAS.includes(r.persona as BuddyPersona) ? (r.persona as BuddyPersona) : DEFAULT_BUDDY.persona,
  };
}

interface BuddyContextValue {
  buddy: BuddySettings;
  setBuddy: (b: BuddySettings) => void;
}

const BuddyContext = createContext<BuddyContextValue>({ buddy: DEFAULT_BUDDY, setBuddy: () => {} });

export function BuddyProvider({ children }: { children: React.ReactNode }) {
  const [buddy, setBuddyState] = useState<BuddySettings>(DEFAULT_BUDDY);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (v) setBuddyState(normalize(JSON.parse(v)));
      })
      .catch(() => {});
  }, []);

  const setBuddy = (b: BuddySettings) => {
    const next = normalize(b);
    setBuddyState(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  };

  return <BuddyContext.Provider value={{ buddy, setBuddy }}>{children}</BuddyContext.Provider>;
}

export function useBuddy(): BuddyContextValue {
  return useContext(BuddyContext);
}
