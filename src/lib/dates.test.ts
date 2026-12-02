import { describe, expect, it } from "vitest";
import { normalizeDate } from "./dates";

describe("normalizeDate (lenient user-typed dates)", () => {
  it("keeps strict ISO untouched", () => {
    expect(normalizeDate("2027-01-01")).toBe("2027-01-01");
    expect(normalizeDate("2026-12-31")).toBe("2026-12-31");
  });

  it("pads single-digit month and day", () => {
    expect(normalizeDate("2027-1-1")).toBe("2027-01-01");
    expect(normalizeDate("2027-1-01")).toBe("2027-01-01");
    expect(normalizeDate("2027-01-1")).toBe("2027-01-01");
    expect(normalizeDate("2027/1/1")).toBe("2027-01-01");
    expect(normalizeDate("2027/12/5")).toBe("2027-12-05");
  });

  it("reads Malaysian day-first order", () => {
    expect(normalizeDate("1/1/2027")).toBe("2027-01-01");
    expect(normalizeDate("31/12/2026")).toBe("2026-12-31");
    expect(normalizeDate("5.12.2027")).toBe("2027-12-05");
    expect(normalizeDate("05/02/2027")).toBe("2027-02-05");
  });

  it("empty and null mean no date", () => {
    expect(normalizeDate("")).toBeNull();
    expect(normalizeDate(null)).toBeNull();
    expect(normalizeDate(undefined)).toBeNull();
  });

  it("rejects invalid dates with null", () => {
    expect(normalizeDate("31/2/2027")).toBeNull(); // 31 Feb doesn't exist
    expect(normalizeDate("2027-13-01")).toBeNull(); // month 13
    expect(normalizeDate("2027-02-30")).toBeNull(); // 30 Feb
    expect(normalizeDate("1/1/27")).toBeNull(); // two-digit year
    expect(normalizeDate("01-01-01")).toBeNull(); // day-first with a tiny "year"
    expect(normalizeDate("2027")).toBeNull();
    expect(normalizeDate("not a date")).toBeNull();
    expect(normalizeDate(20270101)).toBeNull();
  });
});
