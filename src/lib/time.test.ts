import { describe, expect, it } from "vitest";
import { todayMY } from "./time";

describe("todayMY", () => {
  it("uses Malaysian date, not UTC", () => {
    // 2026-12-01 20:30 UTC is already 2 Dec 04:30 in Kuala Lumpur
    expect(todayMY(new Date("2026-12-01T20:30:00Z"))).toBe("2026-12-02");
    expect(todayMY(new Date("2026-12-01T15:59:00Z"))).toBe("2026-12-01");
  });
});
