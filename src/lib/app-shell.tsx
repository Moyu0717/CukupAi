"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  fetchState,
  supabaseConfigured,
  tryCompleteMagicLink,
  tryRestoreSession,
  getSession,
  onSessionChange,
  signOutLocal,
  type StateResponse,
  type ApiError as ApiErr,
} from "@/lib/client";
import { previewState } from "@/lib/preview";

interface AppContextValue {
  state: StateResponse | null;
  loading: boolean;
  error: string | null;
  needsOnboarding: boolean;
  previewMode: boolean;
  authFailed: boolean;
  malay: boolean;
  refresh: () => Promise<void>;
  setState: (s: StateResponse) => void;
  signOut: () => void;
}

const Ctx = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setStateRaw] = useState<StateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [authFailed, setAuthFailed] = useState(false);
  const previewMode = !supabaseConfigured;
  // surfaces when the user picked Bahasa Melayu (set via the mobile app or PATCH /api/profile)
  const malay = state?.profile.language === "ms";

  const load = async () => {
    setLoading(true);
    setError(null);
    if (previewMode) {
      setStateRaw(previewState());
      setNeedsOnboarding(false);
      setLoading(false);
      return;
    }
    try {
      await tryCompleteMagicLink();
      await tryRestoreSession();
      setSignedIn(Boolean(getSession()));
      const s = await fetchState();
      setStateRaw(s);
      setNeedsOnboarding(false);
    } catch (err) {
      const e = err as ApiErr;
      if (e.status === 401) setSignedIn(false);
      else if (e.code === "needs_onboarding") {
        setNeedsOnboarding(true);
        setSignedIn(true);
      } else setError(e.message);
      // remember the auth failure so the gate can send visitors to /welcome
      setAuthFailed(e.status === 401);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    const unsub = onSessionChange(() => setSignedIn(Boolean(getSession())));
    // a tab left open overnight would otherwise keep showing yesterday's budget:
    // when it becomes visible again and the last load was over 60s ago, reload.
    let lastLoadedAt = Date.now();
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastLoadedAt >= 60_000) {
        lastLoadedAt = Date.now();
        void load();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      unsub();
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setState = (s: StateResponse) => setStateRaw(s);

  const signOut = () => {
    // async: supabase-js removes the persisted localStorage session
    void signOutLocal();
    setStateRaw(null);
    setSignedIn(false);
  };

  return (
    <Ctx.Provider
      value={{ state, loading, error, needsOnboarding, previewMode, authFailed, malay, refresh: load, setState, signOut }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
