"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Card, Button, ProgressBar } from "@/components/ui";

import { saveOnboarding, patchProfile, supabaseConfigured, type StateResponse } from "@/lib/client";
import { useApp } from "@/lib/app-shell";

// same list and look as the mobile onboarding / settings screens
const STATES: [string, string][] = [
  ["JHR", "Johor"], ["KDH", "Kedah"], ["KTN", "Kelantan"], ["KUL", "Kuala Lumpur"], ["LBN", "Labuan"], ["MLK", "Melaka"],
  ["NSN", "Negeri Sembilan"], ["PHG", "Pahang"], ["PNG", "Penang"], ["PRK", "Perak"], ["PLS", "Perlis"], ["PJY", "Putrajaya"],
  ["SBH", "Sabah"], ["SWK", "Sarawak"], ["SGR", "Selangor"], ["TRG", "Terengganu"],
];

const STEPS = ["Balance", "Daily essentials", "Emergency reserve", "Next income", "Cadence & state"] as const;

export default function Onboarding() {
  const router = useRouter();
  const { setState, malay } = useApp();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [balance, setBalance] = useState("");
  const [daily, setDaily] = useState("");
  const [reserve, setReserve] = useState("");
  const [incomeDate, setIncomeDate] = useState("");
  const [income, setIncome] = useState("");
  const [incomeMin, setIncomeMin] = useState("");
  const [incomeMax, setIncomeMax] = useState("");
  const [cadence, setCadence] = useState<"monthly" | "semester">("monthly");
  const [stateCode, setStateCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // "1,000" and "1 000" must parse; strip spaces and commas first
  const num = (s: string) => (s.trim() === "" ? NaN : Number(s.replace(/[\s,]/g, "")));

  const next = (e?: FormEvent) => {
    e?.preventDefault();
    setError("");
    if (step === 0 && (isNaN(num(balance)) || num(balance) < 0)) return setError("Please enter your current balance.");
    if (step === 1 && (isNaN(num(daily)) || num(daily) < 0)) return setError("Please enter your daily essentials amount.");
    if (step === 2 && isNaN(num(reserve))) return setError("Enter 0 if you have no emergency reserve yet.");
    if (step === 3 && incomeDate && isNaN(num(income))) return setError("Enter the expected income amount, or clear it.");
    if (step === 3) {
      if ((incomeMin.trim() !== "" && isNaN(num(incomeMin))) || (incomeMax.trim() !== "" && isNaN(num(incomeMax))))
        return setError("Enter a number, or leave it empty.");
      if (incomeMin.trim() !== "" && incomeMax.trim() !== "" && num(incomeMin) > num(incomeMax))
        return setError("Min can't be more than max.");
    }
    if (step === STEPS.length - 1 && !stateCode)
      return setError(malay ? "Sila pilih negeri anda." : "Please choose your state.");
    if (step < STEPS.length - 1) return setStep(step + 1);
    void finish();
  };

  const finish = async () => {
    setBusy(true);
    setError("");
    try {
      if (supabaseConfigured) {
        const saved: StateResponse = await saveOnboarding({
          display_name: name.trim() || undefined,
          balance: num(balance),
          daily_essential: num(daily),
          emergency_reserve: num(reserve) || 0,
          next_income_date: incomeDate || null,
          next_income: income.trim() === "" ? null : num(income),
          income_min: incomeMin.trim() === "" ? undefined : num(incomeMin),
          income_max: incomeMax.trim() === "" ? undefined : num(incomeMax),
        });
        // like the mobile onboarding, keep the cadence and state on the profile
        let s: StateResponse = saved;
        try {
          s = await patchProfile({ state_code: stateCode, income_cadence: cadence });
        } catch {
          // profile update is best-effort; onboarding data is already saved
        }
        // put the returned state into the app context so /home renders it immediately
        setState(s);
        router.replace("/home");
      } else {
        router.replace("/home");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your details.");
      setBusy(false);
    }
  };

  return (
    <div className="paper-texture flex min-h-dvh flex-col px-6 pb-10 pt-12">
      <div className="mx-auto w-full max-w-sm">
        <div className="flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/cukup/onboarding-journal.webp"
            alt=""
            aria-hidden
            className="h-28 w-auto object-contain"
          />
          <p className="mt-1 text-[12px] font-medium tracking-[0.18em] text-ink-soft">
            STEP {step + 1} OF {STEPS.length}
          </p>
        </div>
        <ProgressBar value={((step + 1) / STEPS.length) * 100} className="mt-4" />

        <Card className="mt-6 p-6" key={step}>
          <form onSubmit={next}>
            {step === 0 && (
              <div className="animate-fade">
                <h1 className="text-[20px] font-extrabold tracking-tight text-ink">How much do you have now?</h1>
                <p className="mt-1.5 text-[13px] text-ink-soft">Your available cash balance, in RM.</p>
                <input
                  autoFocus
                  inputMode="decimal"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  placeholder="e.g. 450"
                  className="mt-5 w-full rounded-xl border border-line bg-cream/60 px-4 py-3.5 text-[20px] font-semibold text-ink placeholder:text-ink-soft/50 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
              </div>
            )}
            {step === 1 && (
              <div className="animate-fade">
                <h1 className="text-[20px] font-extrabold tracking-tight text-ink">Daily essentials?</h1>
                <p className="mt-1.5 text-[13px] text-ink-soft">Food, transport and other must-spend, per day on average.</p>
                <input
                  autoFocus
                  inputMode="decimal"
                  value={daily}
                  onChange={(e) => setDaily(e.target.value)}
                  placeholder="e.g. 25"
                  className="mt-5 w-full rounded-xl border border-line bg-cream/60 px-4 py-3.5 text-[20px] font-semibold text-ink placeholder:text-ink-soft/50 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
              </div>
            )}
            {step === 2 && (
              <div className="animate-fade">
                <h1 className="text-[20px] font-extrabold tracking-tight text-ink">Emergency reserve</h1>
                <p className="mt-1.5 text-[13px] text-ink-soft">
                  An amount you keep untouched for emergencies. Mochi keeps it out of safe-to-spend.
                </p>
                <input
                  autoFocus
                  inputMode="decimal"
                  value={reserve}
                  onChange={(e) => setReserve(e.target.value)}
                  placeholder="e.g. 100 (0 if none)"
                  className="mt-5 w-full rounded-xl border border-line bg-cream/60 px-4 py-3.5 text-[20px] font-semibold text-ink placeholder:text-ink-soft/50 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
              </div>
            )}
            {step === 3 && (
              <div className="animate-fade">
                <h1 className="text-[20px] font-extrabold tracking-tight text-ink">When is your next income?</h1>
                <p className="mt-1.5 text-[13px] text-ink-soft">Allowance, PTPTN or salary. Optional — leave empty for a 14-day estimate.</p>
                <input
                  type="date"
                  value={incomeDate}
                  onChange={(e) => setIncomeDate(e.target.value)}
                  className="mt-5 w-full rounded-xl border border-line bg-cream/60 px-4 py-3 text-[15px] text-ink focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
                <input
                  inputMode="decimal"
                  value={income}
                  onChange={(e) => setIncome(e.target.value)}
                  placeholder="Expected amount, e.g. 500"
                  className="mt-3 w-full rounded-xl border border-line bg-cream/60 px-4 py-3.5 text-[16px] font-semibold text-ink placeholder:text-ink-soft/50 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
                <div className="mt-3">
                  <label className="text-[12px] text-ink-soft">Not sure? Give a range (optional)</label>
                  <div className="mt-1 flex gap-3">
                    <input
                      inputMode="decimal"
                      aria-label="Minimum allowance (RM)"
                      value={incomeMin}
                      onChange={(e) => setIncomeMin(e.target.value)}
                      placeholder="Min (RM)"
                      className="w-full rounded-xl border border-line bg-cream/60 px-4 py-2.5 text-[14px] text-ink placeholder:text-ink-soft/50 focus:border-forest focus:outline-none"
                    />
                    <input
                      inputMode="decimal"
                      aria-label="Maximum allowance (RM)"
                      value={incomeMax}
                      onChange={(e) => setIncomeMax(e.target.value)}
                      placeholder="Max (RM)"
                      className="w-full rounded-xl border border-line bg-cream/60 px-4 py-2.5 text-[14px] text-ink placeholder:text-ink-soft/50 focus:border-forest focus:outline-none"
                    />
                  </div>
                </div>
                <div className="mt-3">
                  <label className="text-[12px] text-ink-soft">Display name (optional)</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="mt-1 w-full rounded-xl border border-line bg-cream/60 px-4 py-2.5 text-[14px] text-ink placeholder:text-ink-soft/50 focus:border-forest focus:outline-none"
                  />
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="animate-fade">
                <h1 className="text-[20px] font-extrabold tracking-tight text-ink">Monthly or per semester?</h1>
                <p className="mt-1.5 text-[13px] text-ink-soft">How your money usually arrives.</p>
                <div className="mt-4 flex gap-2">
                  {([["monthly", "Monthly"], ["semester", "Semester"]] as const).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setCadence(k)}
                      className={`flex-1 rounded-xl px-3 py-3 text-[14px] font-medium transition-colors ${
                        cadence === k ? "bg-forest text-white" : "bg-sand text-ink hover:bg-sand/70"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="mt-5 text-[13px] font-medium text-ink">Which state are you in?</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {STATES.map(([code, stateName]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setStateCode(code)}
                      className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                        stateCode === code ? "bg-forest text-white" : "bg-sand text-ink hover:bg-sand/70"
                      }`}
                    >
                      {stateName}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && <p className="mt-3 text-[12.5px] text-risk">{error}</p>}

            <div className="mt-6 flex gap-2">
              {step > 0 && (
                <Button variant="ghost" onClick={() => setStep(step - 1)}>
                  Back
                </Button>
              )}
              <Button type="submit" className="flex-1" disabled={busy}>
                {step < STEPS.length - 1 ? "Continue" : busy ? "Saving…" : "Start planning"}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
