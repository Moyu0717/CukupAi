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
  plansTitle: "Plans", bdaysTitle: "Birthdays", calTitle: "Academic calendar", holidaysTitle: "Public holidays (your state)",
  addBday: "Add birthday", readForMe: "Read it for me", readPhoto: "Read a photo or screenshot", addHoliday: "Add a holiday (e.g. announced by the state)",
  addExpense: "Add expense", addBtn: "Add", savingBtn: "Saving…", saveAnyway: "Save anyway", confirmBtn: "Confirm", ignoreBtn: "Ignore", history: "History",
  yourBuddy: "Your buddy", buddyHint: "Floats on every screen. Tap to talk, drag to move.",
  buddyName: "Name", buddyLook: "Look", buddyPersonality: "Personality", save: "Save",
  lookCat: "Kucing", lookSprout: "Tunas", lookBird: "Burung",
  personaGentle: "Gentle bestie", personaGentleHint: "Warm, never judges",
  personaCheeky: "Cheeky friend", personaCheekyHint: "Teases you, keeps it real",
  personaCoach: "Strict coach", personaCoachHint: "Short, firm, gets results",
  buddyFirstHint: (n: string) => `Hi, I'm ${n}! Tap me to talk, or drag me anywhere.`,
  personaLine: (p: string, left: string) => p === "gentle" ? `Take it slow. ${left} still gets you a proper meal today.` : p === "coach" ? `${left}. Essentials only today.` : `${left} left and you're eyeing boba again? Bold. I respect it.`,
  lowestPoint: "Lowest point", lifelineSub: "Your balance, day by day, until allowance", now: "now", allowanceWord: "allowance", today: "Today", rewind: "Rewind", toConfirm: "To confirm", daysToAllowance: (n: number) => `${n} days to your next allowance`,
  goodMorning: "Good morning", goodAfternoon: "Good afternoon", goodEvening: "Good evening",
  deleteRecordTitle: "Delete this record?",
  deleteRecordBody: (what: string, amount: string, day: string) => `${what} · ${amount} on ${day}. This cannot be undone.`,
  deleteBtn: "Delete", cancelBtn: "Cancel",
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
  plansTitle: "Rancangan", bdaysTitle: "Hari lahir", calTitle: "Kalendar akademik", holidaysTitle: "Cuti umum (negeri anda)",
  addBday: "Tambah hari lahir", readForMe: "Baca untuk saya", readPhoto: "Baca gambar atau tangkapan skrin", addHoliday: "Tambah cuti (cth. umumkan oleh negeri)",
  addExpense: "Tambah perbelanjaan", addBtn: "Tambah", savingBtn: "Menyimpan…", saveAnyway: "Simpan juga", confirmBtn: "Sahkan", ignoreBtn: "Abaikan", history: "Sejarah",
  yourBuddy: "Rakan anda", buddyHint: "Terapung di setiap skrin. Ketik untuk bercakap, seret untuk alih.",
  buddyName: "Nama", buddyLook: "Rupa", buddyPersonality: "Personaliti", save: "Simpan",
  lookCat: "Kucing", lookSprout: "Tunas", lookBird: "Burung",
  personaGentle: "Kawan lembut", personaGentleHint: "Mesra, tak pernah menghakimi",
  personaCheeky: "Kawan nakal", personaCheekyHint: "Suka mengusik, tapi jujur",
  personaCoach: "Jurulatih tegas", personaCoachHint: "Ringkas, tegas, berkesan",
  buddyFirstHint: (n) => `Hai, saya ${n}! Ketik saya untuk bercakap, atau seret ke mana-mana.`,
  personaLine: (p, left) => p === "gentle" ? `Perlahan-lahan. ${left} masih cukup untuk makan elok hari ini.` : p === "coach" ? `${left}. Keperluan sahaja hari ini.` : `Tinggal ${left} dan awak nak boba lagi? Berani. Saya hormat.`,
  lowestPoint: "Titik terendah", lifelineSub: "Baki anda, hari demi hari, sehingga elaun", now: "sekarang", allowanceWord: "elaun", today: "Hari ini", rewind: "Putar balik", toConfirm: "Untuk disahkan", daysToAllowance: (n) => `${n} hari lagi sehingga elaun`,
  goodMorning: "Selamat pagi", goodAfternoon: "Selamat petang", goodEvening: "Selamat malam",
  deleteRecordTitle: "Padam rekod ini?",
  deleteRecordBody: (what, amount, day) => `${what} · ${amount} pada ${day}. Tindakan ini tidak boleh dibatalkan.`,
  deleteBtn: "Padam", cancelBtn: "Batal",
};

export function useT(): Strings {
  const { state } = useSession();
  return state?.profile.language === "ms" ? ms : en;
}
