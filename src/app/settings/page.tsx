"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, PageTitle, Button, Pill } from "@/components/ui";
import { SproutLogo } from "@/components/illustrations";
import { ChevronRight } from "@/components/icons";
import { BuddyAvatar } from "@/components/BuddyAvatar";
import { useApp } from "@/lib/app-shell";
import { PERSONAS, useBuddy } from "@/lib/buddy";
import { supabaseConfigured, post } from "@/lib/client";

export default function SettingsPage() {
  const router = useRouter();
  const { state, previewMode, signOut, malay } = useApp();
  const [settings] = useBuddy();

  return (
    <div className="paper-texture min-h-dvh px-5 pb-10">
      <PageTitle title={malay ? "Tetapan" : "Settings"} />
      <div className="mx-auto mt-4 max-w-md space-y-5">
        <Card className="px-4">
          <Link href="/buddy" className="flex items-center gap-3 py-3.5">
            <BuddyAvatar look={settings.look} size={40} />
            <span className="flex-1">
              <span className="block text-[13.5px] font-bold text-ink">Your buddy</span>
              <span className="text-ink-soft block text-[12px]">
                {settings.name} · {PERSONAS.find((p) => p.id === settings.persona)?.label}
              </span>
            </span>
            <ChevronRight size={16} className="text-ink-soft" />
          </Link>
        </Card>
        <Card className="flex flex-col items-center p-5 text-center">
          <SproutLogo className="h-9 w-14" />
          <p className="font-journal mt-2 text-[18px] font-semibold text-ink">CukupAI</p>
          <p className="text-[12px] text-ink-soft">Plan. Sustain. Grow.</p>
          {state && (
            <p className="mt-3 text-[13px] text-ink">
              {state.profile.display_name ?? "Student"} · balance {`RM${state.profile.balance.toFixed(2)}`}
            </p>
          )}
          <Pill tone={previewMode ? "sand" : "sage"} className="mt-3">
            {previewMode ? "Preview mode — sample data" : "Connected to Supabase"}
          </Pill>
        </Card>

        <Card className="p-4">
          <p className="text-[13px] font-semibold text-ink">About your data</p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
            Your numbers live in Supabase with row-level security — only you can read them. Milo never does the
            maths itself; every amount is computed by tested code. Nothing is written until you press Confirm.
          </p>
        </Card>

        <Card className="divide-y divide-line/70 px-4">
          <div className="py-3.5">
            <p className="text-[13.5px] font-medium text-ink">Re-run onboarding</p>
            <p className="text-[12px] text-ink-soft">Update balance, essentials, reserve or income date</p>
            <Button variant="soft" className="mt-2.5" onClick={() => router.push("/onboarding")}>
              Open onboarding
            </Button>
          </div>
          {state && (
            <div className="py-3.5">
              <p className="text-[13.5px] font-medium text-ink">Demo reset</p>
              <p className="text-[12px] text-ink-soft">Restores demo numbers (only on demo deployments)</p>
              <Button
                variant="ghost"
                className="mt-2.5"
                onClick={async () => {
                  try {
                    await post("/api/demo/reset");
                    window.location.reload();
                  } catch (err) {
                    alert(err instanceof Error ? err.message : "Reset unavailable");
                  }
                }}
              >
                Reset demo data
              </Button>
            </div>
          )}
          <div className="py-3.5">
            <p className="text-[13.5px] font-medium text-ink">{previewMode ? "Exit preview" : "Sign out"}</p>
            <p className="text-[12px] text-ink-soft">
              {previewMode ? "Return to the welcome screen" : "This device will forget your session"}
            </p>
            <Button
              variant="danger"
              className="mt-2.5"
              onClick={() => {
                signOut();
                router.replace("/welcome");
              }}
            >
              {previewMode ? "Back to welcome" : "Sign out"}
            </Button>
          </div>
        </Card>

        <p className="pb-2 text-center text-[11px] text-ink-soft/70">
          {supabaseConfigured ? "v0.1.0 · Supabase connected" : "v0.1.0 · no backend keys configured"}
        </p>
      </div>
    </div>
  );
}
