"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/app-shell";

export default function RootEntry() {
  return <Gate />;
}

function Gate() {
  const { state, loading, needsOnboarding, previewMode, authFailed } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (previewMode || state) {
      if (needsOnboarding) router.replace("/onboarding");
      else router.replace("/home");
    } else if (authFailed) {
      // Supabase configured but no session (or expired) — go to sign-in flow
      router.replace("/welcome");
    } else {
      router.replace("/welcome");
    }
  }, [loading, needsOnboarding, previewMode, state, authFailed, router]);

  return (
    <div className="paper-texture flex min-h-dvh items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <svg viewBox="0 0 64 44" fill="none" className="h-10 w-16 animate-breathe" aria-hidden="true">
          <path d="M32 38 C32 31 32 26 32 21" stroke="#5B7A5B" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M32 26 c -8 -2 -12 -7 -13 -15 8 1 12 6 13 15z" fill="#8FAF8A" />
          <path d="M32 22 c 8 -3 12 -8 13 -16 -8 2 -12 7 -13 16z" fill="#5B7A5B" />
        </svg>
        <p className="text-[13px] text-ink-soft">Opening your journal…</p>
      </div>
    </div>
  );
}
