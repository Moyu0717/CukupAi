"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Card, Button, PageTitle, Loading } from "@/components/ui";
import { useApp } from "@/lib/app-shell";
import { getSession, resetPassword } from "@/lib/client";

// Opened from the recovery email link. The link signs the user in (the app
// shell exchanges the token from the URL), then we set a new password using
// that recovery session.
export default function ResetPassword() {
  const router = useRouter();
  const { loading } = useApp();
  const [noSession, setNoSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!loading && !getSession()) setNoSession(true);
  }, [loading]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await resetPassword(password);
      setDone(true);
    } catch (err) {
      if (err instanceof Error && "status" in err && (err as { status?: number }).status === 401) {
        setError("This reset link has expired. Please request a new one.");
      } else {
        setError(err instanceof Error ? err.message : "Could not update the password.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="paper-texture min-h-dvh px-5 pb-10">
      <PageTitle title="Set a new password" />
      <div className="mx-auto mt-6 max-w-sm">
        {loading ? (
          <Loading />
        ) : noSession ? (
          <Card className="p-6 text-center">
            <p className="text-[14px] leading-relaxed text-ink">
              This reset link is invalid or has expired. Please request a new one.
            </p>
            <Button variant="soft" className="mt-4" onClick={() => router.push("/signin")}>
              Back to sign in
            </Button>
          </Card>
        ) : done ? (
          <Card className="p-6 text-center">
            <p className="text-[14px] leading-relaxed text-ink">Password updated.</p>
            <Button className="mt-4" onClick={() => router.replace("/")}>
              Continue
            </Button>
          </Card>
        ) : (
          <Card className="p-6">
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label htmlFor="new-password" className="mb-1.5 block text-[13px] font-medium text-ink">
                  New password
                </label>
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Choose a password (min 6)"
                  className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] text-ink placeholder:text-ink-soft/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
              </div>
              <div>
                <label htmlFor="confirm-password" className="mb-1.5 block text-[13px] font-medium text-ink">
                  Confirm new password
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Repeat the password"
                  className="w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[14.5px] text-ink placeholder:text-ink-soft/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
              </div>
              {error && <p className="text-[12.5px] text-risk">{error}</p>}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Please wait…" : "Update password"}
              </Button>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
