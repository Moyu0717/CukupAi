"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageTitle } from "@/components/ui";
import { BuddyAvatar, type BuddyLook } from "@/components/BuddyAvatar";
import { PERSONAS, personaLine, useBuddy, type BuddyPersona } from "@/lib/buddy";
import { useApp } from "@/lib/app-shell";

const LOOKS: { id: BuddyLook; malay: string; english: string }[] = [
  { id: "cat", malay: "Kucing", english: "Cat" },
  { id: "sprout", malay: "Tunas", english: "Sprout" },
  { id: "bird", malay: "Burung", english: "Bird" },
];

export default function BuddyPage() {
  const router = useRouter();
  const { state, malay } = useApp();
  const [settings, save] = useBuddy();
  const [draft, setDraft] = useState(settings);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const left = state?.today_budget?.left;
  const personaLabel = PERSONAS.find((p) => p.id === draft.persona)?.label ?? "";

  return (
    <div className="font-display mx-auto min-h-dvh max-w-[430px] bg-page px-5 pb-44">
      <PageTitle title="Your buddy" />
      <p className="text-[12.5px] text-ink-soft">Floats on every screen. Tap to talk, drag to move.</p>

      <div className="bg-leaf relative mt-4 h-[214px] overflow-hidden rounded-[28px]">
        <div className="flex flex-col items-center px-6 pt-5">
          <div className="glass w-full rounded-2xl p-3 text-[13px] font-semibold">
            {left == null ? "…" : personaLine(draft.persona, left)}
          </div>
          <p className="text-ink-soft mt-1.5 self-end text-[11px]">— {draft.name || "Buddy"}</p>
        </div>
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2">
          <BuddyAvatar look={draft.look} size={118} />
        </div>
      </div>

      <section className="mt-6">
        <label htmlFor="buddy-name" className="text-[13px] font-semibold text-ink">
          Name
        </label>
        <input
          id="buddy-name"
          value={draft.name}
          maxLength={16}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder="Buddy"
          className="bg-card border-line h-12 mt-2 w-full rounded-xl border px-4 text-[15px] text-ink outline-none placeholder:text-ink-soft/60 focus:border-ink"
        />
      </section>

      <section className="mt-6">
        <p className="text-[13px] font-semibold text-ink">Look</p>
        <div className="mt-2 grid grid-cols-3 gap-2.5">
          {LOOKS.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={draft.look === l.id}
              onClick={() => setDraft({ ...draft, look: l.id })}
              className={`bg-card flex flex-col items-center gap-1.5 rounded-2xl border-2 py-3 ${
                draft.look === l.id ? "border-ink" : "border-transparent"
              }`}
            >
              <BuddyAvatar look={l.id} size={52} />
              <span className="text-[12px] font-semibold text-ink">{malay ? l.malay : l.english}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6">
        <p className="text-[13px] font-semibold text-ink">Personality</p>
        <div className="mt-2 space-y-2.5">
          {PERSONAS.map((p) => {
            const selected = draft.persona === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setDraft({ ...draft, persona: p.id as BuddyPersona })}
                className={`bg-card flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left ${
                  selected ? "border-ink bg-card" : "border-transparent bg-card/55"
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    selected ? "border-ink" : "border-ink-soft/50"
                  }`}
                >
                  {selected && <span className="bg-ink h-2.5 w-2.5 rounded-full" />}
                </span>
                <span>
                  <span className="block text-[14px] font-bold text-ink">{p.label}</span>
                  <span className="text-ink-soft block text-[12px]">{p.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <button
        type="button"
        onClick={() => {
          save(draft);
          router.push("/home");
        }}
        className="bg-night text-white fixed inset-x-5 bottom-6 mx-auto h-14 max-w-[390px] rounded-full text-[15px] font-bold active:scale-[0.98]"
      >
        Save {draft.name || "Buddy"}
      </button>
    </div>
  );
}
