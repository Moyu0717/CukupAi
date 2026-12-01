import { describe, expect, it } from "vitest";
import { SAMPLE_NOTIFICATIONS, parseNotification } from "./notify";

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
});
