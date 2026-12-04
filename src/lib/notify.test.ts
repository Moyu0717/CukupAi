import { describe, expect, it } from "vitest";
import { SAMPLE_NOTIFICATIONS, isOwnName, parseNotification } from "./notify";

describe("notification parser", () => {
  it("reads the demo samples", () => {
    const r = SAMPLE_NOTIFICATIONS.map((n) => parseNotification(n.title, n.text));
    expect(r[0]).toEqual({ ok: true, parsed: { type: "expense", amount: 8.5, merchant: "ZUS COFFEE UTEM", category: "food" } });
    expect(r[1]).toMatchObject({ ok: true, parsed: { type: "expense", amount: 23.9, merchant: "GRABFOOD", category: "food" } });
    expect(r[2]).toMatchObject({ ok: true, parsed: { type: "expense", amount: 12, category: "transport" } });
    expect(r[3]).toMatchObject({ ok: true, parsed: { type: "income", amount: 50, merchant: "ALI BIN AHMAD" } });
    expect(r[4]).toEqual({ ok: false, reason: "ignored" });
  });
  it("handles Malay text and thousands", () => {
    expect(parseNotification("Maybank", "Pembayaran RM1,250.00 kepada KOLEJ KEDIAMAN berjaya.")).toMatchObject({
      ok: true, parsed: { type: "expense", amount: 1250, merchant: "KOLEJ KEDIAMAN" },
    });
    expect(parseNotification("Promo", "Get RM5 off your next order!")).toEqual({ ok: false, reason: "ignored" });
    expect(parseNotification("Shopee", "Your order of RM30.00 is on the way")).toEqual({ ok: false, reason: "unclear" });
  });
  it("handles Chinese bank texts", () => {
    expect(parseNotification("MAE", "您已成功转账RM 8.00 给Celine Hew Boon Ling。")).toEqual({
      ok: true, parsed: { type: "expense", amount: 8, merchant: "Celine Hew Boon Ling", category: "other" },
    });
    expect(parseNotification("OCTO", "您已收到来自ALI的RM 50.00")).toEqual({
      ok: true, parsed: { type: "income", amount: 50, merchant: null, category: "other" },
    });
    expect(parseNotification("Maybank", "您已收到来自ALI的转账RM 50.00")).toEqual({
      ok: true, parsed: { type: "income", amount: 50, merchant: null, category: "other" },
    });
  });
});

describe("ILMUcode review cases", () => {
  const p = (title: string, text: string) => parseNotification(title, text);
  it("#1 DR / CR bank SMS", () => {
    expect(p("CIMB", "CIMB: Acct xxxx1234 DR RM45.00 02Dec 16:45 TNG MALAYSIA")).toMatchObject({ ok: true, parsed: { type: "expense", amount: 45 } });
    expect(p("RHB", "RHB: RM120.00 CR 02/12 Acct xx8890 REF DUITNOW")).toMatchObject({ ok: true, parsed: { type: "income", amount: 120 } });
    expect(p("Maybank", "RM45.00 telah didebit daripada akaun anda")).toMatchObject({ ok: true, parsed: { type: "expense", merchant: null } });
    expect(p("Maybank", "RM50.00 dikreditkan ke akaun anda")).toMatchObject({ ok: true, parsed: { type: "income" } });
  });
  it("#2 DuitNow", () => {
    expect(p("MAE", "DuitNow transfer of RM50.00 to MUHAMMAD ALI is successful")).toMatchObject({ ok: true, parsed: { type: "expense", amount: 50, merchant: "MUHAMMAD ALI" } });
    expect(p("MAE", "Pembayaran QR DuitNow RM12.90 di TEALIVE berjaya")).toMatchObject({ ok: true, parsed: { type: "expense", merchant: "TEALIVE", category: "food" } });
  });
  it("#3 balance is not the amount", () => {
    expect(p("TNG Digital", "Balance RM120.50. Payment RM25.00 to KK SUPER MART successful.")).toMatchObject({ ok: true, parsed: { amount: 25, merchant: "KK SUPER MART", category: "shopping" } });
    expect(p("TNG", "Baki RM45.20. Bayaran RM8.50 kepada ZUS COFFEE berjaya.")).toMatchObject({ ok: true, parsed: { amount: 8.5, merchant: "ZUS COFFEE" } });
    expect(p("BigPay", "Available balance RM300.00. Transaction RM45.00 at AIRASIA approved.")).toMatchObject({ ok: true, parsed: { amount: 45, type: "expense" } });
  });
  it("#4 wallet top-up is ignored", () => {
    expect(p("TNG eWallet", "Top-up of RM100.00 successful.")).toEqual({ ok: false, reason: "ignored" });
    expect(p("TNG", "Top-up RM100.00 berjaya.")).toEqual({ ok: false, reason: "ignored" });
  });
  it("#5 #6 more success words", () => {
    expect(p("Boost", "Boost: RM10.00 sent to FOODPANDA successfully")).toMatchObject({ ok: true, parsed: { type: "expense", merchant: "FOODPANDA", category: "food" } });
    expect(p("OCTO", "Transaksi RM88.00 di UNIQLO telah diluluskan")).toMatchObject({ ok: true, parsed: { type: "expense", merchant: "UNIQLO", category: "shopping" } });
    expect(p("GO by Bank Islam", "RM30.00 transaksi kepada KEDAI UTEM pada 02/12")).toMatchObject({ ok: true, parsed: { type: "expense", merchant: "KEDAI UTEM", category: "education" } });
    expect(p("PBe", "Pindahan dana RM500.00 kepada ALI bin ABU telah berjaya")).toMatchObject({ ok: true, parsed: { type: "expense", amount: 500 } });
  });
  it("#8 no over-broad category matches", () => {
    expect(p("Maybank", "You paid RM30.00 to ABC BUSINESS SDN BHD")).toMatchObject({ ok: true, parsed: { category: "other" } });
    expect(p("Maybank", "You paid RM30.00 to SURPLUS TRADING yesterday")).toMatchObject({ ok: true, parsed: { category: "other" } });
    expect(p("GrabPay", "Paid with GrabPay RM6.50 at TEA LIVE")).toMatchObject({ ok: true, parsed: { category: "food" } });
    expect(p("Court", "You paid RM20.00 to FUTSAL ARENA for badminton game")).toMatchObject({ ok: true, parsed: { category: "other" } });
  });
  it("#13 Malay incoming transfer and merchant in title", () => {
    expect(p("MAE", "Pindahan RM50.00 dari ALI bin ABU berjaya")).toMatchObject({ ok: true, parsed: { type: "income", amount: 50 } });
    expect(p("Paid at WARUNG KAK NAH", "You paid RM9.00")).toMatchObject({ ok: true, parsed: { merchant: "WARUNG KAK NAH", category: "food" } });
  });
});

describe("own-name matching (own-account transfers)", () => {
  it("matches only when every display-name token appears in the merchant", () => {
    expect(isOwnName("Celine Hew Boon Ling", "Celine Hew")).toBe(true);
    expect(isOwnName("Celine Tan", "Celine Hew")).toBe(false);
    expect(isOwnName("Celine Hew Boon Ling", "Celine")).toBe(false);
  });
  it("returns false for missing inputs", () => {
    expect(isOwnName(null, "Celine Hew")).toBe(false);
    expect(isOwnName("Celine Hew", null)).toBe(false);
    expect(isOwnName(null, null)).toBe(false);
    expect(isOwnName(undefined, undefined)).toBe(false);
  });
});

describe("balance word after the amount (review batch 2)", () => {
  const p = (title: string, text: string) => parseNotification(title, text);
  it("skips amounts followed by a balance word", () => {
    expect(p("CIMB", "You paid RM8.00. RM500 available balance")).toMatchObject({ ok: true, parsed: { type: "expense", amount: 8 } });
    expect(p("CIMB", "RM1,200.00 baki semasa. You paid RM45.00 to TNB")).toMatchObject({ ok: true, parsed: { type: "expense", amount: 45 } });
  });
});
