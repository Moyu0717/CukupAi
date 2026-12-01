"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Card, Button, PageTitle } from "@/components/ui";
import { sendMagicLink, supabaseConfigured } from "@/lib/client";

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      await sendMagicLink(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the link.");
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
              magic-link sign-in.
            </p>
            <Button variant="soft" className="mt-4" onClick={() => router.push("/onboarding")}>
              Continue in preview mode
            </Button>
          </Card>
        ) : sent ? (
          <Card className="p-6 text-center">
            <p className="text-[15px] font-semibold text-ink">Check your inbox</p>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
              We sent a sign-in link to <span className="font-medium text-ink">{email}</span>. Open it on this
              device and you&apos;ll be signed in automatically.
            </p>
          </Card>
        ) : (
          <Card className="p-6">
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-[13px] font-medium text-ink">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] text-ink placeholder:text-ink-soft/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
              </div>
              {error && <p className="text-[12.5px] text-risk">{error}</p>}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Sending…" : "Send magic link"}
              </Button>
              <p className="text-center text-[11.5px] leading-relaxed text-ink-soft/80">
                Passwordless sign-in via Supabase — no password to remember.
              </p>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
