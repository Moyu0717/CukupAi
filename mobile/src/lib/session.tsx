import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState as RNAppState } from "react-native";
import type { AppState } from "./cukup-api";
import { api, supabase } from "./supabase";
import { refreshWidget } from "@/widget/handler";
import { registerBackgroundRefresh } from "./background";
import { updateTodayNotification } from "./today-notification";
import { clearToday, removeLegacyKey } from "./today-cache";
import { flushNotifications } from "./notification-listener";

interface Ctx {
  session: Session | null;
  ready: boolean;
  state: AppState | null;
  needsOnboarding: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  setState: (s: AppState) => void;
  reset: () => void;
}

const SessionContext = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [state, setStateRaw] = useState<AppState | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // remembers who was signed in, so sign-out can wipe their cached widget data
  const prevUserId = useRef<string | null>(null);
  const refreshRef = useRef<() => Promise<void> | undefined>(undefined);
  const lastRefreshAt = useRef(0);

  useEffect(() => {
    void removeLegacyKey();
    supabase.auth
      .getSession()
      .then(({ data }) => {
        setSession(data.session);
        prevUserId.current = data.session?.user?.id ?? null;
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
    // track who is signed in as it changes, so sign-out can wipe their cached widget data
    const { data } = supabase.auth.onAuthStateChange((_e, s) => {
      if (s) prevUserId.current = s.user?.id ?? null;
      setSession(s);
    });
    // Supabase recommends refreshing tokens only while the app is in the foreground
    // if the app sat in the background overnight, the cached
    // budget is from yesterday — re-fetch on return, throttled to once a minute
    const sub = RNAppState.addEventListener("change", (s) => {
      if (s === "active") {
        supabase.auth.startAutoRefresh();
        if (Date.now() - lastRefreshAt.current >= 60_000) void refreshRef.current?.();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });
    return () => {
      data.subscription.unsubscribe();
      sub.remove();
    };
  }, []);

  const setState = useCallback((s: AppState) => {
    setStateRaw(s);
    setNeedsOnboarding(false);
    void updateTodayNotification(s.today_budget);
    void refreshWidget(s, session?.user?.id);
    void registerBackgroundRefresh().catch(() => undefined);
  }, [session?.user?.id]);

  const refresh = useCallback(async () => {
    if (!session) return;
    try {
      setError(null);
      setState(await api.state());
      void flushNotifications();
      lastRefreshAt.current = Date.now();
    } catch (e) {
      const err = e as { status?: number; code?: string; message: string };
      if (err.code === "needs_onboarding") setNeedsOnboarding(true);
      else if (err.status === 401) {
        // token expired server-side: refresh the Supabase session once, then retry
        try {
          await supabase.auth.refreshSession();
          setState(await api.state());
          void flushNotifications();
          lastRefreshAt.current = Date.now();
        } catch (e2) {
          const err2 = e2 as { code?: string };
          if (err2?.code === "needs_onboarding") setNeedsOnboarding(true);
          else {
            // still failing with a bad token — sign out so the app shows sign-in
            await supabase.auth.signOut().catch(() => undefined);
          }
        }
      }
      else setError(err.message);
    }
  }, [session, setState]);

  // wipe the in-memory budget state (used after "delete all my data", so Back
  // on Home can never re-show data that no longer exists)
  const reset = useCallback(() => {
    setStateRaw(null);
    setNeedsOnboarding(true);
    setError(null);
  }, []);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    if (session) void refresh();
    else {
      // sign-out: forget the cached widget number so the home screen never
      // shows the previous user's money
      const prevId = prevUserId.current;
      if (prevId) void clearToday(prevId).then(() => refreshWidget(undefined, null));
      prevUserId.current = null;
      setStateRaw(null);
    }
  }, [session, refresh]);

  return (
    <SessionContext.Provider value={{ session, ready, state, needsOnboarding, error, refresh, setState, reset }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const c = useContext(SessionContext);
  if (!c) throw new Error("useSession outside SessionProvider");
  return c;
}
