import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { AppState as RNAppState } from "react-native";
import type { AppState } from "./cukup-api";
import { api, supabase } from "./supabase";
import { refreshWidget } from "@/widget/handler";
import { registerBackgroundRefresh } from "./background";
import { updateTodayNotification } from "./today-notification";

interface Ctx {
  session: Session | null;
  ready: boolean;
  state: AppState | null;
  needsOnboarding: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  setState: (s: AppState) => void;
}

const SessionContext = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [state, setStateRaw] = useState<AppState | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    // Supabase recommends refreshing tokens only while the app is in the foreground
    const sub = RNAppState.addEventListener("change", (s) => (s === "active" ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh()));
    return () => {
      data.subscription.unsubscribe();
      sub.remove();
    };
  }, []);

  const setState = useCallback((s: AppState) => {
    setStateRaw(s);
    setNeedsOnboarding(false);
    void updateTodayNotification(s.today_budget);
    void refreshWidget(s.today_budget);
    void registerBackgroundRefresh().catch(() => undefined);
  }, []);

  const refresh = useCallback(async () => {
    if (!session) return;
    try {
      setError(null);
      setState(await api.state());
    } catch (e) {
      const err = e as { status?: number; code?: string; message: string };
      if (err.code === "needs_onboarding") setNeedsOnboarding(true);
      else setError(err.message);
    }
  }, [session, setState]);

  useEffect(() => {
    if (session) void refresh();
    else setStateRaw(null);
  }, [session, refresh]);

  return (
    <SessionContext.Provider value={{ session, ready, state, needsOnboarding, error, refresh, setState }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const c = useContext(SessionContext);
  if (!c) throw new Error("useSession outside SessionProvider");
  return c;
}
