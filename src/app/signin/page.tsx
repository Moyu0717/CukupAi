"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Card, Button, PageTitle } from "@/components/ui";
import { useApp } from "@/lib/app-shell";
import { getSession, signInWithPassword, signUpWithPassword, requestPasswordReset, supabaseConfigured } from "@/lib/client";

// Email + password, same as the mobile app. Old magic links still complete via
// tryCompleteMagicLink in the app shell.
export default function SignIn() {
  const router = useRouter();
  const { refresh } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [view, setView] = useState<"form" | "forgot">("form");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      // email confirmation is off in our Supabase, so sign-up signs in directly
      if (mode === "signin") {
        await signInWithPassword(email, password);
        // let the root gate decide: returning users go to /home, new ones onboarding
        await refresh();
        router.replace("/");
      } else {
        await signUpWithPassword(email, password);
        if (getSession()) {
          // a fresh account has no profile yet — go straight to onboarding
          await refresh();
          router.replace("/onboarding");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  };

  const sendReset = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the reset link.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="paper-texture min-h-dvh px-5 pb-10">
      <PageTitle title="Sign in" />
      <div className="mx-auto mt-6 max-w-sm">
        {!supabaseConfigured ? (
          <Card className="p-5 text-center">
            <p className="text-[14px] leading-relaxed text-ink">
              Sign-in is not available in this deployment.
            </p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
              Set <code className="font-mono text-[11px]">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code className="font-mono text-[11px]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to enable Supabase
              sign-in.
            </p>
            <Button variant="soft" className="mt-4" onClick={() => router.push("/onboarding")}>
              Continue in preview mode
            </Button>
          </Card>
        ) : (
          <Card className="p-6">
            {view === "forgot" ? (
              sent ? (
                <div className="space-y-4 text-center">
                  <p className="text-[14px] leading-relaxed text-ink">
                    If an account exists for that email, we&apos;ve sent a reset link. Check your inbox (and
                    spam).
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setView("form");
                      setSent(false);
                      setError("");
                    }}
                    className="text-[12.5px] font-medium text-forest transition-colors hover:text-ink"
                  >
                    Back to sign in
                  </button>
                </div>
              ) : (
                <form onSubmit={sendReset} className="space-y-4">
                  <div>
                    <label htmlFor="reset-email" className="mb-1.5 block text-[13px] font-medium text-ink">
                      Email
                    </label>
                    <input
                      id="reset-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] text-ink placeholder:text-ink-soft/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                    />
                  </div>
                  {error && <p className="text-[12.5px] text-risk">{error}</p>}
                  <Button type="submit" className="w-full" disabled={busy}>
                    {busy ? "Sending…" : "Send reset link"}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setView("form");
                      setError("");
                    }}
                    className="w-full py-1 text-center text-[12.5px] font-medium text-ink-soft transition-colors hover:text-ink"
                  >
                    Back to sign in
                  </button>
                </form>
              )
            ) : (
              <>
              <form onSubmit={submit} className="space-y-4">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-[13px] font-medium text-ink">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] text-ink placeholder:text-ink-soft/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
              </div>
              <div>
                <label htmlFor="password" className="mb-1.5 block text-[13px] font-medium text-ink">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "signin" ? "Your password" : "Choose a password (min 6)"}
                  className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] text-ink placeholder:text-ink-soft/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
              </div>
              {mode === "signin" && (
                <button
                  type="button"
                  onClick={() => {
                    setView("forgot");
                    setError("");
                  }}
                  className="w-full text-right text-[12.5px] font-medium text-forest transition-colors hover:text-ink"
                >
                  Forgot password?
                </button>
              )}
              {error && <p className="text-[12.5px] text-risk">{error}</p>}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
              </Button>
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "signin" ? "signup" : "signin");
                  setError("");
                }}
                className="w-full py-1 text-center text-[12.5px] font-medium text-ink-soft transition-colors hover:text-ink"
              >
                {mode === "signin" ? "New here? Create an account" : "Have an account? Sign in"}
              </button>
            </form>
              </>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
