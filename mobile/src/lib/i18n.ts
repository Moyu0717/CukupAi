import { useSession } from "./session";

// English / Bahasa Melayu strings (ILMUcode review #12). Language = profile.language ("ms" = Malay).
const en = {
  home: "Home", planner: "Planner", milo: "Milo", whatIf: "What-if", records: "Records", settings: "Settings",
  hi: "Hi", leftToday: "Left for today", onTrack: "On track", tight: "Tight", overToday: "Over today",
  spentOf: (s: string, a: string) => `Spent ${s} of ${a}`, daysTo: (n: number, est: boolean) => `${n} days to ${est ? "period end" : "allowance"}`,
  dayType: { class_weekday: "Class day", class_weekend: "Weekend", break: "Sem break", holiday: "Public holiday", ramadan: "Ramadan" },
  lifeline: "Lifeline", safeExtra: "Safe to spend extra", shortFrom: (d: string) => `Short of money from ${d}`,
  belowReserve: (d: string) => `Below reserve from ${d}`, noShortfall: "No shortfall before next income",
  comingUp: "Coming up", owedToYou: "Owed to you", todaysBudget: "Today's budget",
  showOnLock: "Show on lock screen & notification bar", showOnLockHint: "An ongoing notification with what's left for today",
  language: "Bahasa Melayu", languageHint: "Use Malay in the app and notifications",
};
type Strings = typeof en;
const ms: Strings = {
  home: "Utama", planner: "Perancang", milo: "Milo", whatIf: "Bagaimana jika", records: "Rekod", settings: "Tetapan",
  hi: "Hai", leftToday: "Baki untuk hari ini", onTrack: "Terkawal", tight: "Ketat", overToday: "Melebihi bajet",
  spentOf: (s, a) => `Belanja ${s} daripada ${a}`, daysTo: (n, est) => `${n} hari lagi sehingga ${est ? "akhir tempoh" : "elaun"}`,
  dayType: { class_weekday: "Hari kuliah", class_weekend: "Hujung minggu", break: "Cuti semester", holiday: "Cuti umum", ramadan: "Ramadan" },
  lifeline: "Talian hayat", safeExtra: "Selamat dibelanjakan", shortFrom: (d) => `Tak cukup duit mulai ${d}`,
  belowReserve: (d) => `Bawah simpanan kecemasan mulai ${d}`, noShortfall: "Cukup sehingga pendapatan seterusnya",
  comingUp: "Akan datang", owedToYou: "Hutang kepada anda", todaysBudget: "Bajet hari ini",
  showOnLock: "Papar di skrin kunci & bar pemberitahuan", showOnLockHint: "Pemberitahuan tetap dengan baki hari ini",
  language: "Bahasa Melayu", languageHint: "Guna Bahasa Melayu dalam app dan pemberitahuan",
};

export function useT(): Strings {
  const { state } = useSession();
  return state?.profile.language === "ms" ? ms : en;
}
