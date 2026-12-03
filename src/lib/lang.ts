// Milo answers in the user's language (ILMUcode review #14). Fixed strings for when the model
// isn't the one talking: clarifying questions and fallbacks.
export type Lang = "zh" | "ms" | "en";

const MALAY = /\b(saya|aku|tak|tidak|duit|beli|berapa|hari ini|semalam|bayar|belanja|kawan|makan|boleh|nak|untuk|dengan|minggu)\b/i;

export function detectLang(text: string): Lang {
  if (/[一-鿿]/.test(text)) return "zh";
  if (MALAY.test(text)) return "ms";
  return "en";
}

type Strings = {
  noReceivable: (who: string) => string;
  manyReceivables: (list: string) => string;
  confirmDetail: (msg: string) => string;
  shortfall: (date: string) => string;
  canSpend: (rm: number) => string;
  rewindWhich: string;
  rewindNotFound: (q: string) => string;
  sayAgain: string;
  confirmCards: string;
  simulateOnly: string;
  noTransaction: (q: string) => string;
  manyTransactions: (list: string) => string;
  noEvent: (q: string) => string;
  manyEvents: (list: string) => string;
  noReceivableToDelete: (who: string) => string;
  deletingTransaction: (label: string) => string;
  cancellingEvent: (name: string) => string;
  deletingReceivable: (who: string) => string;
};

export const T: Record<Lang, Strings> = {
  zh: {
    noReceivable: (w) => `我找不到「${w}」的待收款。是谁还你钱呢？`,
    manyReceivables: (l) => `有好几笔：${l}。是哪一笔？`,
    confirmDetail: (m) => `我需要再确认一下：${m}`,
    shortfall: (d) => `这样的话，你可能在 ${d} 开始缺钱。`,
    canSpend: (rm) => `这样做之后，你还有 RM${rm} 可以额外使用。`,
    rewindWhich: "你想倒流哪一笔开销呢？例如「上周的奶茶」。",
    rewindNotFound: (q) => `我在记录里找不到「${q}」的开销。`,
    sayAgain: "嗯？可以再说一次吗？",
    confirmCards: "帮你整理好了，确认一下？",
    simulateOnly: "这只是模拟，还没有记账。要记录的话，请单独说一次。",
    noTransaction: (q) => `我找不到「${q}」这笔交易。你想删除哪一笔？`,
    manyTransactions: (l) => `有好几笔：${l}。是哪一笔？`,
    noEvent: (q) => `我找不到计划「${q}」。你想取消哪一个？`,
    manyEvents: (l) => `有好几个：${l}。是哪一个？`,
    noReceivableToDelete: (w) => `我找不到「${w}」的待收款。要删除哪一笔？`,
    deletingTransaction: (l) => `要删除这一笔吗？${l}`,
    cancellingEvent: (n) => `要取消「${n}」这个计划吗？`,
    deletingReceivable: (w) => `要删除「${w}」的待收款吗？`,
  },
  ms: {
    noReceivable: (w) => `Saya tak jumpa hutang daripada "${w}". Siapa yang bayar balik?`,
    manyReceivables: (l) => `Ada beberapa: ${l}. Yang mana satu?`,
    confirmDetail: (m) => `Saya perlu sahkan dulu: ${m}`,
    shortfall: (d) => `Kalau begitu, duit anda mungkin tak cukup mulai ${d}.`,
    canSpend: (rm) => `Selepas itu, anda masih boleh belanja RM${rm} lagi.`,
    rewindWhich: 'Perbelanjaan mana yang anda nak "undur masa"? Contoh: "bubble tea minggu lepas".',
    rewindNotFound: (q) => `Saya tak jumpa perbelanjaan "${q}" dalam rekod.`,
    sayAgain: "Hmm? Boleh ulang sekali lagi?",
    confirmCards: "Dah siap, sila sahkan.",
    simulateOnly: "Ini simulasi sahaja, tiada rekod disimpan. Untuk simpan, cakap sekali lagi.",
    noTransaction: (q) => `Saya tak jumpa transaksi "${q}". Nak padam yang mana?`,
    manyTransactions: (l) => `Ada beberapa: ${l}. Yang mana satu?`,
    noEvent: (q) => `Saya tak jumpa pelan "${q}". Nak batalkan yang mana?`,
    manyEvents: (l) => `Ada beberapa: ${l}. Yang mana satu?`,
    noReceivableToDelete: (w) => `Saya tak jumpa hutang daripada "${w}". Nak padam yang mana?`,
    deletingTransaction: (l) => `Padam transaksi ini? ${l}`,
    cancellingEvent: (n) => `Batalkan pelan "${n}"?`,
    deletingReceivable: (w) => `Padam hutang daripada "${w}"?`,
  },
  en: {
    noReceivable: (w) => `I can't find money owed by "${w}". Who paid you back?`,
    manyReceivables: (l) => `There are a few: ${l}. Which one?`,
    confirmDetail: (m) => `Let me check one thing: ${m}`,
    shortfall: (d) => `If you do that, you may run short from ${d}.`,
    canSpend: (rm) => `After that, you can still spend RM${rm} extra.`,
    rewindWhich: 'Which spending do you want to rewind? For example "bubble tea last week".',
    rewindNotFound: (q) => `I can't find any "${q}" spending in your records.`,
    sayAgain: "Sorry, could you say that again?",
    confirmCards: "Here you go, please confirm.",
    simulateOnly: "That was just a simulation — nothing was saved. Tell me again to record it.",
    noTransaction: (q) => `I can't find a transaction "${q}". Which one should I delete?`,
    manyTransactions: (l) => `There are a few: ${l}. Which one?`,
    noEvent: (q) => `I can't find a plan "${q}". Which one should I cancel?`,
    manyEvents: (l) => `There are a few: ${l}. Which one?`,
    noReceivableToDelete: (w) => `I can't find money owed by "${w}". Which reminder should I delete?`,
    deletingTransaction: (l) => `Delete this entry? ${l}`,
    cancellingEvent: (n) => `Cancel the plan "${n}"?`,
    deletingReceivable: (w) => `Delete the pending money from "${w}"?`,
  },
};
