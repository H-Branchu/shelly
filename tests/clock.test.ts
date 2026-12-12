import { describe, expect, test } from "bun:test";
import { formatClock, msUntilNextMinute } from "../src/ui/formatClock";

describe("clock", () => {
  test("zero-pads and uses 24 hours in both languages", () => {
    const morning = new Date(2026, 6, 10, 7, 5, 30);
    const night = new Date(2026, 6, 10, 23, 45, 0);
    expect(formatClock(morning, "en")).toBe("07:05");
    expect(formatClock(morning, "ro")).toBe("07:05");
    expect(formatClock(night, "en")).toBe("23:45");
    expect(formatClock(night, "ro")).toBe("23:45");
  });

  test("midnight is 00:00, not 24:00", () => {
    expect(formatClock(new Date(2026, 6, 10, 0, 0, 0), "en")).toBe("00:00");
  });

  test("ticks on the next minute boundary", () => {
    expect(msUntilNextMinute(new Date(2026, 6, 10, 12, 0, 0, 0))).toBe(60_000);
    expect(msUntilNextMinute(new Date(2026, 6, 10, 12, 0, 45, 500))).toBe(14_500);
  });
});
