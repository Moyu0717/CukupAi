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

export interface ParsedNotification {
  type: "expense" | "income";
  amount: number; // RM
  merchant: string | null;
  category: string;
}

const IGNORE = /\b(otp|tac|one[- ]time|verification code|kod pengesahan|password|login|log masuk|promo|voucher|cashback up to|win|reminder|due)\b/i;
const INCOME = /\b(received|receive|credited|credit(?:ed)? to your|refund(?:ed)?|cashback|transfer(?:red)? to you|terima|diterima|dikreditkan|top[- ]?up successful|reload successful|money in)\b/i;
const EXPENSE = /\b(paid|pay(?:ment)?|spent|debited|purchase|charged|deducted|transferred|sent|bayaran|pembayaran|dibayar|dipotong|didebit|pindahan|transaction of)\b/i;
const AMOUNT = /(?:RM|MYR)\s?([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i;
const MERCHANT = /\b(?:to|at|kepada|di|from|daripada|merchant:?)\s+([A-Za-z0-9&'.\-@ ]{2,40}?)(?=\s+(?:on|pada|via|using|for|with|ref|at|berjaya|successful|is|was|has)\b|[.,;!(]|$)/i;

const CATEGORY_WORDS: [string, RegExp][] = [
  ["food", /grabfood|foodpanda|shopeefood|mcd|mcdonald|kfc|starbucks|zus|tealive|chagee|mixue|mamak|restoran|restaurant|cafe|kopitiam|nasi|bakery|food|makan|domino|pizza|subway|7-eleven|7eleven|family ?mart|marrybrown|texas|secret recipe/i],
  ["transport", /grab(?!food|mart)|bolt|airasia ride|maxim|rapid|mrt|lrt|ktm|touch ?n ?go toll|plus|petronas|shell|caltex|bhp|petrol|parking|easybook|bus|redbus/i],
  ["shopping", /shopee|lazada|tiktok shop|uniqlo|mr ?diy|watsons|guardian|aeon|lotus|mydin|giant|99 ?speedmart|econsave|zara|h&m/i],
  ["bills", /unifi|maxis|celcom|digi|u mobile|yes|tnb|tenaga|syabas|air selangor|indah water|astro|reload|prepaid|postpaid/i],
  ["entertainment", /netflix|spotify|youtube|steam|gsc|tgv|mbo|cinema|disney|apple\.com|google play|game/i],
  ["education", /utem|university|universiti|kolej|bookstore|popular|mph|printing|fotostat|ptptn/i],
];

export function guessCategory(text: string, type: "expense" | "income"): string {
  if (type === "income") return /ptptn|scholarship|biasiswa|allowance|elaun/i.test(text) ? "allowance" : "other";
  for (const [cat, re] of CATEGORY_WORDS) if (re.test(text)) return cat;
  return "other";
}

export type RuleResult = { ok: true; parsed: ParsedNotification } | { ok: false; reason: "ignored" | "no_amount" | "unclear" };

export function parseNotification(title: string | null, text: string | null): RuleResult {
  const all = `${title ?? ""} ${text ?? ""}`.replace(/\s+/g, " ").trim();
  if (!all) return { ok: false, reason: "no_amount" };
  if (IGNORE.test(all) && !/\b(paid|received|debited|credited)\b/i.test(all)) return { ok: false, reason: "ignored" };
  const am = AMOUNT.exec(all);
  if (!am) return { ok: false, reason: "no_amount" };
  const amount = Number(am[1].replace(/,/g, ""));
  if (!(amount > 0)) return { ok: false, reason: "no_amount" };
  const isIn = INCOME.test(all);
  const isOut = EXPENSE.test(all);
  // "received" beats "transfer": "You have received a transfer of RM50"
  const type = isIn ? "income" : isOut ? "expense" : null;
  if (!type) return { ok: false, reason: "unclear" };
  const merchant = MERCHANT.exec(text ?? all)?.[1]?.trim() ?? null;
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
