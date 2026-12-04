// Turn a bank / e-wallet notification into a transaction guess. Rules first (free, instant);
// the LLM is only asked for known finance apps when the rules can't read it.

export const FINANCE_APPS: Record<string, string> = {
  "my.com.tngdigital.ewallet": "Touch 'n Go eWallet",
  "com.maybank2u.life": "MAE by Maybank",
  "com.maybank2u.m2umobile": "Maybank2u",
  "com.cimb.cimbocto": "CIMB OCTO",
  "com.cimbmalaysia": "CIMB Clicks",
  "com.grabtaxi.passenger": "Grab",
  "com.shopee.my": "Shopee",
  "com.shopeepay.my": "ShopeePay",
  "com.rhbgroup.rhbmobilebanking": "RHB",
  "com.hongleongbank.hlbmobile": "Hong Leong",
  "com.pbebank.mpay": "Public Bank",
  "com.bankislam.go": "Bank Islam",
  "my.com.bsn.mybsn": "BSN",
  "com.boost.wallet": "Boost",
  "com.bigpay": "BigPay",
};

// Keep DEFAULT_FINANCE_APPS in mobile/src/lib/notification-listener.ts in sync with this list.
// Apps outside both fixed lists are still finance apps when their package/label looks like a
// bank or wallet (GX Bank, AEON, Boost Bank...) — same keywords as the mobile side.
const FINANCE_KEYWORDS = ["gxbank", "gx bank", "aeonbank", "boostbank", "bank", "ewallet", "e-wallet", "wallet", "pay"];

export function looksLikeFinanceApp(pkg: string, label = ""): boolean {
  const hay = `${pkg} ${label}`.toLowerCase();
  return FINANCE_KEYWORDS.some((k) => hay.includes(k));
}

/** Known finance app, or one that keyword-matches (GX Bank, any bank/wallet app). */
export function isFinanceApp(pkg: string): boolean {
  return pkg in FINANCE_APPS || looksLikeFinanceApp(pkg);
}

/** True when the merchant is the user's own name: a transfer between own accounts. */
export function isOwnName(merchant: string | null | undefined, displayName: string | null | undefined): boolean {
  const tokens = (s: string | null | undefined) =>
    (s ?? "").toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
  const own = tokens(displayName);
  if (own.length < 2) return false;
  const merch = tokens(merchant);
  return own.every((t) => merch.includes(t));
}

export interface ParsedNotification {
  type: "expense" | "income";
  amount: number; // RM
  merchant: string | null;
  category: string;
}

const IGNORE = /\b(otp|tac|one[- ]time|verification code|kod pengesahan|password|login|log masuk|promo|voucher|cashback up to|win|reminder|due)\b/i;
// Moving your own money into a wallet is neither spending nor income (ILMUcode review #4).
const TOPUP = /\b(top[- ]?up|reload|tambah nilai)\b/i;
// Strong direction words first: they decide even when weaker words also appear.
const STRONG_OUT = /\b(debited|didebit|dipotong|deducted|charged)\b|\bDR\b/;
const STRONG_IN = /\b(credited|dikreditkan|received|receive|terima|diterima|refund(?:ed)?|money in|pindahan masuk|wang masuk)\b|\bCR\b/;
// "Pindahan RM50 dari ALI" / "transfer from ALI" = money in (review #13)
const FROM_SOMEONE = /\b(?:dari|daripada|from)\s+(?!akaun|account|your|anda)[A-Za-z]/i;
const TRANSFER = /\b(pindahan|transfer|duitnow)\b/i;
const EXPENSE = /\b(paid|pay(?:ment)?|spent|purchase|transferred|sent|menghantar|bayaran|pembayaran|dibayar|pindahan|pindahan dana|transaction|transaksi|approved|diluluskan|duitnow|qr)\b/i;
// Chinese bank texts. \b never matches next to CJK characters, so these are checked
// separately, after STRONG_* and before the English rules.
const ZH_EXPENSE = /转账成功|转账|付款|支付|消费|扣款|已付/;
const ZH_INCOME = /收到|已收到|入账|到账|转入|收款/;
// "您已成功转账RM 8.00 给Celine Hew Boon Ling。" -> everything after 给/向 up to 。 or end
const ZH_MERCHANT = /[给向]([^。]{2,40}?)(?=。|$)/;
const AMOUNT = /(?:RM|MYR)\s?([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/gi;
// Amounts right after these words are the balance, not the transaction (review #3)
const BALANCE_BEFORE = /(balance|baki|bal\.?|available|tersedia)\s*(?:is|ialah|:)?\s*$/i;
// Amounts right before these words are also the balance ("RM500 available balance")
const BALANCE_AFTER = /^\s*(?:available\s+)?(balance|baki|bal\.?|tersedia|left|remaining|baki semasa)\b/i;
const MERCHANT = /\b(?:to|at|kepada|di|from|dari|daripada|merchant:?)\s+([A-Za-z0-9&'.\-@ ]{2,40}?)(?=\s+(?:on|pada|via|using|for|with|ref|at|berjaya|successful|successfully|is|was|has|telah|approved)\b|[.,;!(]|$)/i;
const NOT_MERCHANT = /^(your|anda|akaun|account|acct|you)\b/i;

const CATEGORY_WORDS: [string, RegExp][] = [
  ["food", /\b(grabfood|foodpanda|shopeefood|mcd|mcdonald'?s?|kfc|starbucks|zus|tealive|tea live|chagee|mixue|mamak|restoran|restaurant|cafe|kopitiam|nasi|bakery|food|makan|domino'?s|pizza|subway|marrybrown|texas|secret recipe|kantin|kafeteria|dewan makan|food ?court|vending|bazar|bazaar|warung|gerai)\b/i],
  ["shopping", /\b(grabmart|pandamart|shopee|lazada|tiktok shop|uniqlo|mr ?diy|watsons|guardian|aeon|lotus'?s?|mydin|giant|99 ?speedmart|econsave|zara|h&m|kk ?super ?mart|kk ?mart|kkmart|7-eleven|7eleven|family ?mart|familymart)\b/i],
  ["transport", /\b(grab ?(?:car|bike|taxi|ride)|your grab ride|bolt|airasia ride|maxim|rapid ?kl|rapid|mrt|lrt|ktm|ktmb|ets|transnasional|touch ?n ?go toll|plus highway|petronas|shell|caltex|bhp|petrol|parking|easybook|bus|redbus|rfid|saman)\b/i],
  ["bills", /\b(unifi|maxis|celcom|digi|celcomdigi|u ?mobile|yes 4g|ytl communications|tnb|tenaga|syabas|air selangor|indah water|astro|prepaid|postpaid|hotlink)\b/i],
  ["entertainment", /\b(netflix|spotify|youtube premium|steam|gsc|tgv|mbo|cinema|disney\+?|apple\.com|google play|mobile game|game top[- ]?up|in[- ]app)\b/i],
  ["education", /\b(utem|uitm|ukm|upm|usm|utm|um|utar|uiam|iium|university|universiti|kolej|bookstore|popular|mph|printing|fotostat|ptptn|yuran|exam fee)\b/i],
];

export function guessCategory(text: string, type: "expense" | "income"): string {
  if (type === "income") return /\b(ptptn|jpa|scholarship|biasiswa|allowance|elaun|mara|zakat)\b/i.test(text) ? "allowance" : "other";
  for (const [cat, re] of CATEGORY_WORDS) if (re.test(text)) return cat;
  return "other";
}

export type RuleResult = { ok: true; parsed: ParsedNotification } | { ok: false; reason: "ignored" | "no_amount" | "unclear" };

/** The transaction amount: the first RM figure that is not labelled as a balance. */
export function pickAmount(all: string): number | null {
  const found: number[] = [];
  for (const m of all.matchAll(AMOUNT)) {
    if (BALANCE_BEFORE.test(all.slice(Math.max(0, m.index! - 25), m.index))) continue;
    // "RM500 available balance": the figure followed by a balance word is the balance too
    if (BALANCE_AFTER.test(all.slice(m.index! + m[0].length, m.index! + m[0].length + 25))) continue;
    found.push(Number(m[1].replace(/,/g, "")));
  }
  return found.find((n) => n > 0) ?? null;
}

function direction(all: string): "expense" | "income" | null {
  if (STRONG_OUT.test(all)) return "expense";
  if (STRONG_IN.test(all)) return "income";
  if (ZH_INCOME.test(all)) return "income";
  if (ZH_EXPENSE.test(all)) return "expense";
  if (TRANSFER.test(all) && FROM_SOMEONE.test(all) && !/\b(to|kepada)\s+[A-Za-z]/i.test(all)) return "income";
  if (EXPENSE.test(all)) return "expense";
  return null;
}

export function parseNotification(title: string | null, text: string | null): RuleResult {
  const all = `${title ?? ""} ${text ?? ""}`.replace(/\s+/g, " ").trim();
  if (!all) return { ok: false, reason: "no_amount" };
  if (IGNORE.test(all) && !/\b(paid|received|debited|credited)\b/i.test(all)) return { ok: false, reason: "ignored" };
  if (TOPUP.test(all) && !/\b(prepaid|hotlink|mobile|game)\b/i.test(all)) return { ok: false, reason: "ignored" };
  const amount = pickAmount(all);
  if (amount === null) return { ok: false, reason: "no_amount" };
  const type = direction(all);
  if (!type) return { ok: false, reason: "unclear" };
  // Grab and ShopeePay put the merchant in the title (review #13)
  let merchant: string | null = null;
  for (const part of [text, title]) {
    if (!part) continue;
    const zh = ZH_MERCHANT.exec(part)?.[1]?.trim();
    if (zh) { merchant = zh; break; }
    const m = MERCHANT.exec(part)?.[1]?.trim();
    if (m && !NOT_MERCHANT.test(m)) { merchant = m; break; }
  }
  return { ok: true, parsed: { type, amount, merchant, category: guessCategory(all, type) } };
}

/** Sample notifications for the demo's "simulate notification" button. */
export const SAMPLE_NOTIFICATIONS = [
  { package: "my.com.tngdigital.ewallet", title: "Payment successful", text: "You have paid RM8.50 to ZUS COFFEE UTEM." },
  { package: "com.maybank2u.life", title: "MAE", text: "You've spent RM23.90 at GRABFOOD on 02 Dec." },
  { package: "com.grabtaxi.passenger", title: "Your ride receipt", text: "RM12.00 paid for your Grab ride to Melaka Sentral." },
  { package: "com.cimb.cimbocto", title: "Money in", text: "You have received RM50.00 from ALI BIN AHMAD." },
  { package: "my.com.tngdigital.ewallet", title: "TAC", text: "Your TAC is 482913. Do not share it." },
];
