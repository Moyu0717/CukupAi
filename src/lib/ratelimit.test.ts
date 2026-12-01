import { describe, expect, it } from "vitest";
import { allow } from "./ratelimit";

describe("allow", () => {
  it("blocks after the limit and frees up after the window", () => {
    const t = 1_000_000;
    for (let i = 0; i < 3; i++) expect(allow("u1", 3, 60_000, t + i)).toBe(true);
    expect(allow("u1", 3, 60_000, t + 10)).toBe(false);
    expect(allow("u1", 3, 60_000, t + 60_001)).toBe(true);
    expect(allow("u2", 3, 60_000, t)).toBe(true);
  });
});
