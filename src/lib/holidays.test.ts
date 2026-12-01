import { describe, expect, it } from "vitest";
import { feedUrl, parseIcs } from "./holidays";

const ics = `BEGIN:VCALENDAR\r
BEGIN:VEVENT\r
DTSTART;VALUE=DATE:20261225\r
DTEND;VALUE=DATE:20261226\r
SUMMARY:Christmas Day\r
END:VEVENT\r
BEGIN:VEVENT\r
DTSTART;VALUE=DATE:20270206\r
DTEND;VALUE=DATE:20270208\r
SUMMARY:Chinese New \r
 Year\r
END:VEVENT\r
END:VCALENDAR`;

describe("holidays", () => {
  it("parses all-day and multi-day events", () => {
    expect(parseIcs(ics)).toEqual([
      { date: "2026-12-25", name: "Christmas Day" },
      { date: "2027-02-06", name: "Chinese New Year" },
      { date: "2027-02-07", name: "Chinese New Year" },
    ]);
  });
  it("builds state feed urls", () => {
    expect(feedUrl("MY", "MLK")).toBe("https://www.officeholidays.com/ics-clean/malaysia/melaka");
    expect(feedUrl("MY", null)).toBe("https://www.officeholidays.com/ics-clean/malaysia");
    expect(feedUrl("SG", "MLK")).toBe("https://www.officeholidays.com/ics-clean/singapore");
    expect(feedUrl("XX")).toBeNull();
  });
});
