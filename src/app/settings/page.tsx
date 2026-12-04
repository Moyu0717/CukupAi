"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Card, PageTitle, Button, Pill } from "@/components/ui";
import { SproutLogo } from "@/components/illustrations";
import { ChevronRight } from "@/components/icons";
import { BuddyAvatar } from "@/components/BuddyAvatar";
import { useApp } from "@/lib/app-shell";
import { PERSONAS, useBuddy } from "@/lib/buddy";
import { deleteMyData, patchProfile, post, supabaseConfigured } from "@/lib/client";

// same list and look as the mobile settings screen
const STATES: [string, string][] = [
  ["JHR", "Johor"], ["KDH", "Kedah"], ["KTN", "Kelantan"], ["KUL", "Kuala Lumpur"], ["LBN", "Labuan"], ["MLK", "Melaka"],
  ["NSN", "Negeri Sembilan"], ["PHG", "Pahang"], ["PNG", "Penang"], ["PRK", "Perak"], ["PLS", "Perlis"], ["PJY", "Putrajaya"],
  ["SBH", "Sabah"], ["SWK", "Sarawak"], ["SGR", "Selangor"], ["TRG", "Terengganu"],
];

// accepts "YYYY-M-D", "D/M/YYYY", "D-M-YYYY"; returns "YYYY-MM-DD" or null
function toIsoDate(input: string): string | null {
  const p = input.trim().replace(/-/g, "/").split("/").map((x) => x.trim());
  if (p.length !== 3 || p.some((x) => !/^\d{1,4}$/.test(x))) return null;
  const n = p.map(Number);
  let y: number, m: number, d: number;
  if (p[0].length === 4) [y, m, d] = n;
  else if (p[2].length === 4) [d, m, y] = n;
  else return null;
  if (y < 1000 || m < 1 || m > 12 || d < 1) return null;
  const utc = new Date(Date.UTC(y, m - 1, d));
  if (utc.getUTCFullYear() !== y || utc.getUTCMonth() !== m - 1 || utc.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const isoToDisplay = (iso: string | null) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${Number(d)}/${Number(m)}/${y}`;
};

const parseAmount = (s: string) => (s.trim() === "" ? NaN : Number(s.replace(/[\s,]/g, "")));

export default function SettingsPage() {
  const router = useRouter();
  const { state, refresh, previewMode, signOut, malay, setState } = useApp();
  const [settings] = useBuddy();
  const p = state?.profile;

  const [money, setMoney] = useState({ balance: "", daily: "", date: "", income: "", cadence: "monthly" as "monthly" | "semester", stateCode: "" });
  const [savingMoney, setSavingMoney] = useState(false);
  const [moneyMsg, setMoneyMsg] = useState<string | null>(null);
  const [langMsg, setLangMsg] = useState<string | null>(null);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDemoReset, setConfirmDemoReset] = useState(false);
  const [demoResetBusy, setDemoResetBusy] = useState(false);
  const [demoResetErr, setDemoResetErr] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // pre-fill (and re-sync) the form whenever the server profile changes
  useEffect(() => {
    if (!p) return;
    setMoney({
      balance: String(p.balance),
      daily: String(p.daily_essential),
      date: isoToDisplay(p.next_income_date),
      income: p.next_income === null || p.next_income === undefined ? "" : String(p.next_income),
      cadence: p.income_cadence === "semester" ? "semester" : "monthly",
      stateCode: p.state_code ?? "",
    });
  }, [p?.balance, p?.daily_essential, p?.next_income_date, p?.next_income, p?.income_cadence, p?.state_code]);

  async function saveMoney() {
    if (!p) return;
    const balance = money.balance.trim() ? parseAmount(money.balance) : p.balance;
    const daily = money.daily.trim() ? parseAmount(money.daily) : p.daily_essential;
    const incomeRaw = money.income.trim();
    const income = incomeRaw ? parseAmount(incomeRaw) : p.next_income ?? 0;
    if (![balance, daily, income].every((n) => Number.isFinite(n) && n >= 0)) {
      setMoneyMsg(malay ? "Sila masukkan nombor yang sah." : "Please enter a valid number.");
      return;
    }
    if (money.date.trim() && !toIsoDate(money.date)) {
      setMoneyMsg(malay ? "Sila masukkan tarikh sebenar, cth. 1/1/2027." : "Please enter a real date, e.g. 1/1/2027.");
      return;
    }
    setSavingMoney(true);
    setMoneyMsg(null);
    try {
      // send only the fields the user actually changed
      const updates: Parameters<typeof patchProfile>[0] = {};
      if (money.balance.trim() && balance !== p.balance) updates.balance = balance;
      if (money.daily.trim() && daily !== p.daily_essential) updates.daily_essential = daily;
      const iso = money.date.trim() ? toIsoDate(money.date) : null;
      if ((iso ?? null) !== (p.next_income_date ?? null)) updates.next_income_date = iso;
      if (incomeRaw && income !== (p.next_income ?? null)) updates.next_income = income;
      // an emptied field with an amount on file clears the next allowance
      if (!incomeRaw && p.next_income != null) updates.next_income = null;
      if (money.cadence !== p.income_cadence) updates.income_cadence = money.cadence;
      // empty means no state chosen yet: don't send it
      if (money.stateCode !== (p.state_code ?? "") && money.stateCode !== "") updates.state_code = money.stateCode;
      if (Object.keys(updates).length) {
        setState(await patchProfile(updates));
        await refresh();
      }
      setMoneyMsg(malay ? "Disimpan" : "Saved");
      setTimeout(() => setMoneyMsg(null), 3000);
    } catch (e) {
      setMoneyMsg(e instanceof Error ? e.message : malay ? "Tidak dapat menyimpan. Cuba lagi." : "Could not save. Try again.");
    } finally {
      setSavingMoney(false);
    }
  }

  async function toggleLanguage(v: boolean) {
    try {
      setState(await patchProfile({ language: v ? "ms" : "mixed" }));
    } catch (e) {
      setLangMsg(e instanceof Error ? e.message : null);
    }
  }

  async function onDemoReset() {
    setDemoResetBusy(true);
    setDemoResetErr(null);
    try {
      await post("/api/demo/reset");
      window.location.reload();
    } catch (err) {
      setDemoResetErr(err instanceof Error ? err.message : "Reset unavailable");
      setConfirmDemoReset(false);
      setDemoResetBusy(false);
    }
  }

  async function onDelete() {
    // irreversible server-side wipe: require a second tap before it happens
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 5000);
      return;
    }
    setDeleting(true);
    try {
      await deleteMyData();
      signOut();
      router.replace("/welcome");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : malay ? "Tidak dapat memadam. Cuba lagi." : "Could not delete your data. Try again.");
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  const inputCls =
    "mt-1 w-full rounded-xl border border-line bg-cream/60 px-4 py-2.5 text-[15px] font-medium text-ink placeholder:text-ink-soft/50 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20";

  return (
    <div className="paper-texture min-h-dvh px-5 pb-10">
      <PageTitle title={malay ? "Tetapan" : "Settings"} />
      <div className="mx-auto mt-4 max-w-md space-y-5">
        {p && (
          <Card className="p-4">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
              {malay ? "WANG SAYA" : "MY MONEY"}
            </p>
            <p className="mt-3 text-[13px] font-medium text-ink">{malay ? "Baki sekarang" : "Balance now"}</p>
            <input
              inputMode="decimal"
              value={money.balance}
              onChange={(e) => setMoney({ ...money, balance: e.target.value })}
              className={inputCls}
            />
            <p className="mt-1 text-[11.5px] text-ink-soft">
              {malay ? "Tersilap? Betulkan dan kami akan betulkan." : "Got this wrong? Change it and we'll correct it."}
            </p>
            <p className="mt-3 text-[13px] font-medium text-ink">{malay ? "Belanja harian" : "Daily spending"}</p>
            <input
              inputMode="decimal"
              value={money.daily}
              onChange={(e) => setMoney({ ...money, daily: e.target.value })}
              className={inputCls}
            />
            <p className="mt-3 text-[13px] font-medium text-ink">{malay ? "Tarikh elaun seterusnya" : "Next allowance date"}</p>
            <input
              inputMode="numeric"
              placeholder={malay ? "cth. 1/1/2027" : "e.g. 1/1/2027"}
              value={money.date}
              onChange={(e) => setMoney({ ...money, date: e.target.value })}
              className={inputCls}
            />
            <p className="mt-3 text-[13px] font-medium text-ink">{malay ? "Jumlah elaun seterusnya" : "Next allowance amount"}</p>
            <input
              inputMode="decimal"
              value={money.income}
              onChange={(e) => setMoney({ ...money, income: e.target.value })}
              className={inputCls}
            />
            {money.income.trim() === "" && p.next_income != null && (
              <p className="mt-1 text-[11.5px] text-warn">
                {malay
                  ? "Menyimpan akan membuang jumlah elaun seterusnya."
                  : "Saving will remove your next allowance amount."}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              {([["monthly", malay ? "Bulanan" : "Monthly"], ["semester", malay ? "Semester" : "Semester"]] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setMoney({ ...money, cadence: k })}
                  className={`flex-1 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors ${
                    money.cadence === k ? "bg-forest text-white" : "bg-sand text-ink hover:bg-sand/70"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-[13px] font-medium text-ink">{malay ? "Negeri" : "State"}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMoney({ ...money, stateCode: "" })}
                className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                  money.stateCode === "" ? "bg-forest text-white" : "bg-sand text-ink hover:bg-sand/70"
                }`}
              >
                {malay ? "Pilih negeri anda" : "Choose your state"}
              </button>
              {STATES.map(([code, name]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setMoney({ ...money, stateCode: code })}
                  className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                    money.stateCode === code ? "bg-forest text-white" : "bg-sand text-ink hover:bg-sand/70"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
            {moneyMsg && (
              <p className={`mt-3 text-[12.5px] ${moneyMsg === (malay ? "Disimpan" : "Saved") ? "text-forest" : "text-risk"}`}>
                {moneyMsg}
              </p>
            )}
            <Button className="mt-3 w-full" disabled={savingMoney} onClick={() => void saveMoney()}>
              {savingMoney ? (malay ? "Menyimpan…" : "Saving…") : malay ? "Simpan perubahan" : "Save changes"}
            </Button>
          </Card>
        )}

        <Card className="px-4">
          <Link href="/buddy" className="flex items-center gap-3 py-3.5">
            <BuddyAvatar look={settings.look} size={40} />
            <span className="flex-1">
              <span className="block text-[13.5px] font-bold text-ink">{malay ? "Buddy anda" : "Your buddy"}</span>
              <span className="text-ink-soft block text-[12px]">
                {settings.name} · {PERSONAS.find((per) => per.id === settings.persona)?.label}
              </span>
            </span>
            <ChevronRight size={16} className="text-ink-soft" />
          </Link>
          <div className="flex items-center gap-3 border-t border-line/70 py-3.5">
            <span className="flex-1">
              <span className="block text-[13.5px] font-medium text-ink">{malay ? "Bahasa" : "Language"}</span>
              <span className="text-ink-soft block text-[12px]">
                {malay ? "Paparkan aplikasi dalam Bahasa Melayu" : "Show the app in Bahasa Melayu"}
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={malay}
              aria-label="Bahasa Melayu"
              onClick={() => void toggleLanguage(!malay)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${malay ? "bg-forest" : "bg-sand"}`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${malay ? "left-[22px]" : "left-0.5"}`}
              />
            </button>
          </div>
          {langMsg && <p className="pb-3 text-[12.5px] text-risk">{langMsg}</p>}
        </Card>

        <Card className="flex flex-col items-center p-5 text-center">
          <SproutLogo className="h-9 w-14" />
          <p className="mt-2 text-[18px] font-extrabold tracking-tight text-ink">CukupAI</p>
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
          <p className="text-[13px] font-semibold text-ink">{malay ? "Tentuan data anda" : "About your data"}</p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
            {malay
              ? "Nombor anda disimpan dalam Supabase dengan row-level security — hanya anda boleh membacanya. Rakan anda tidak pernah mengira sendiri; setiap jumlah dikira oleh kod yang telah diuji. Tiada apa-apa ditulis sehingga anda tekan Sahkan."
              : "Your numbers live in Supabase with row-level security — only you can read them. Your buddy never does the maths itself; every amount is computed by tested code. Nothing is written until you press Confirm."}
          </p>
        </Card>

        <Card className="divide-y divide-line/70 px-4">
          {state && process.env.NEXT_PUBLIC_ALLOW_DEMO_RESET === "1" && (
            <div className="py-3.5">
              <p className="text-[13.5px] font-medium text-ink">Demo reset</p>
              <p className="text-[12px] text-ink-soft">Restores demo numbers (only on demo deployments)</p>
              <Button variant="ghost" className="mt-2.5" onClick={() => setConfirmDemoReset(true)}>
                Reset demo data
              </Button>
              {demoResetErr && <p className="mt-2 text-[12px] text-risk">{demoResetErr}</p>}
            </div>
          )}
          <div className="py-3.5">
            <p className="text-[13.5px] font-medium text-ink">{previewMode ? "Exit preview" : malay ? "Log keluar" : "Sign out"}</p>
            <p className="text-[12px] text-ink-soft">
              {previewMode
                ? "Return to the welcome screen"
                : malay
                  ? "Peranti ini akan lupa sesi anda"
                  : "This device will forget your session"}
            </p>
            {!previewMode && (
              <Button variant="ghost" className="mt-2.5" onClick={() => setConfirmSignOut(true)}>
                {malay ? "Log keluar" : "Sign out"}
              </Button>
            )}
            {previewMode && (
              <Button
                variant="danger"
                className="mt-2.5"
                onClick={() => {
                  signOut();
                  router.replace("/welcome");
                }}
              >
                Back to welcome
              </Button>
            )}
          </div>
          <div className="py-3.5">
            <p className="text-[13.5px] font-medium text-ink">
              {confirmDelete ? (malay ? "Tekan sekali lagi untuk padam" : "Tap again to delete") : malay ? "Padam semua data saya" : "Delete all my data"}
            </p>
            <p className="text-[12px] text-ink-soft">This cannot be undone</p>
            <Button variant="danger" className="mt-2.5" disabled={deleting} onClick={() => void onDelete()}>
              {confirmDelete ? (malay ? "Padam sekarang" : "Delete now") : malay ? "Padam semua" : "Delete all"}
            </Button>
            {deleting && <p className="mt-2 text-[12px] text-ink-soft">{malay ? "Memadam…" : "Deleting…"}</p>}
            {msg && <p className="mt-2 text-[12px] text-risk">{msg}</p>}
          </div>
        </Card>

        <p className="pb-2 text-center text-[11px] text-ink-soft/70">
          {supabaseConfigured ? "v0.1.0 · Supabase connected" : "v0.1.0 · no backend keys configured"}
        </p>
      </div>

      {confirmDemoReset && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40"
          onClick={() => setConfirmDemoReset(false)}
        >
          <div
            className="w-full max-w-md rounded-t-[24px] bg-card p-5 pb-8 shadow-lift"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" />
            <p className="text-center text-[16px] font-semibold text-ink">Reset to demo numbers?</p>
            <p className="mt-1.5 text-center text-[13px] text-ink-soft">
              All your records will be replaced with the demo data.
            </p>
            <div className="mt-5 flex gap-3">
              <Button variant="soft" className="flex-1" onClick={() => setConfirmDemoReset(false)}>
                Cancel
              </Button>
              <Button variant="danger" className="flex-1" disabled={demoResetBusy} onClick={() => void onDemoReset()}>
                Reset
              </Button>
            </div>
          </div>
        </div>
      )}

      {confirmSignOut && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40"
          onClick={() => setConfirmSignOut(false)}
        >
          <div
            className="w-full max-w-md rounded-t-[24px] bg-card p-5 pb-8 shadow-lift"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" />
            <p className="text-center text-[16px] font-semibold text-ink">{malay ? "Log keluar?" : "Sign out?"}</p>
            <p className="mt-1.5 text-center text-[13px] text-ink-soft">
              {malay
                ? "Data anda kekal disimpan. Log masuk semula bila-bila masa."
                : "Your data stays saved. Sign in again any time."}
            </p>
            <div className="mt-5 flex gap-3">
              <Button variant="soft" className="flex-1" onClick={() => setConfirmSignOut(false)}>
                {malay ? "Batal" : "Cancel"}
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                onClick={() => {
                  setConfirmSignOut(false);
                  signOut();
                  router.replace("/welcome");
                }}
              >
                {malay ? "Log keluar" : "Sign out"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
