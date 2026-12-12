import { describe, expect, test } from "bun:test";
import { countText, easeOutCubic, parseCountable } from "../src/share/countUp";

describe("wrapped count-up", () => {
  test("splits numbers from their units", () => {
    expect(parseCountable("41,072")).toEqual({ value: 41072, decimals: 0, grouped: true, suffix: "" });
    expect(parseCountable("6.5h")).toEqual({ value: 6.5, decimals: 1, grouped: false, suffix: "h" });
    expect(parseCountable("2.4 L")).toEqual({ value: 2.4, decimals: 1, grouped: false, suffix: " L" });
    expect(parseCountable("96%")).toEqual({ value: 96, decimals: 0, grouped: false, suffix: "%" });
  });

  test("a name is not a number", () => {
    expect(parseCountable("Shelly Demo")).toBeNull();
    expect(parseCountable("")).toBeNull();
  });

  test("starts at zero and ends exactly on the real text", () => {
    for (const text of ["41,072", "6.5h", "2.4 L", "96%", "7h", "0"]) {
      const c = parseCountable(text)!;
      expect(countText(c, 1)).toBe(text);
      expect(countText(c, 0)).toBe(countText({ ...c, value: 0 }, 1));
    }
  });

  test("keeps commas and decimals on the way up", () => {
    const c = parseCountable("41,072")!;
    expect(countText(c, 0.5)).toMatch(/^\d{1,2},\d{3}$/);
    expect(countText(parseCountable("6.5h")!, 0.5)).toMatch(/^\d\.\dh$/);
  });

  test("eases out and stays in range", () => {
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(2)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });
});
