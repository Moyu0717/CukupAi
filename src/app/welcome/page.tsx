"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { SproutLogo, LeafLine } from "@/components/illustrations";

export default function Welcome() {
  const router = useRouter();
  return (
    <div className="paper-texture flex min-h-dvh flex-col items-center px-6 pb-10 pt-16">
      <SproutLogo className="h-10 w-16" />
      <h1 className="font-journal mt-3 text-[34px] font-semibold tracking-wide text-ink">CukupAI</h1>
      <p className="mt-1.5 text-[13px] font-medium tracking-[0.22em] text-ink-soft">PLAN · SUSTAIN · GROW</p>

      <div className="mt-6 w-full max-w-[430px] flex-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/cukup/onboarding-journal.webp"
          alt="An open journal with a young plant growing from its pages"
          className="hero-blend h-full max-h-[380px] w-full object-contain"
        />
      </div>

      <LeafLine className="mt-4 w-44 opacity-80" />

      <p className="mt-4 max-w-[300px] text-center text-[13px] leading-relaxed text-ink-soft">
        Know how many days your money can last — and what happens before you spend it.
      </p>

      <div className="mt-auto w-full max-w-sm pt-8">
        <Button onClick={() => router.push("/onboarding")} className="w-full py-3.5">
          Get Started <span aria-hidden>→</span>
        </Button>
        <button
          onClick={() => router.push("/signin")}
          className="mt-4 w-full py-2 text-center text-[13.5px] font-medium text-ink-soft transition-colors hover:text-ink"
        >
          Sign in
        </button>
      </div>
    </div>
  );
}
