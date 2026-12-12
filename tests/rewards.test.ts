import { describe, expect, test } from "bun:test";

// src/api.ts looks at `window` when it loads; tests have none.
(globalThis as { window?: unknown }).window ??= globalThis;
const { MIN_GAP_MS, REPORT_EVERY_MS, shouldReport } = await import("../src/rewards/healthReport");
const { todaysGoal } = await import("../src/rewards/store");
const { sponsorLogo } = await import("../src/rewards/sponsors");

const NOW = Date.parse("2027-07-08T18:00:00Z");

describe("when the phone reports Shelly's health", () => {
  test("straight away the first time", () => {
    expect(shouldReport(null, 70, NOW)).toBe(true);
  });

  test("not again right after, even if health moved", () => {
    expect(shouldReport({ at: NOW - 5_000, percent: 70 }, 65, NOW)).toBe(false);
  });

  test("a change is sent once the short gap has passed", () => {
    expect(shouldReport({ at: NOW - MIN_GAP_MS, percent: 70 }, 65, NOW)).toBe(true);
  });

  test("no change: only every few minutes", () => {
    expect(shouldReport({ at: NOW - MIN_GAP_MS * 2, percent: 70 }, 70, NOW)).toBe(false);
    expect(shouldReport({ at: NOW - REPORT_EVERY_MS, percent: 70 }, 70, NOW)).toBe(true);
  });

  test("often enough that every 5-minute window gets a reading", () => {
    expect(REPORT_EVERY_MS).toBeLessThan(5 * 60_000);
  });
});

describe("rewards helpers", () => {
  const day = (n: number) => ({
    day: n,
    date: "2027-07-07",
    goal: 50,
    reward: "water_free" as const,
    sponsor: "beach-please",
    status: "today" as const,
    average: null,
    samples: 0,
  });
  const state = (current: number) => ({
    festival_start: "2027-07-07",
    festival_days: 5,
    current_day: current,
    days: [1, 2, 3, 4, 5].map(day),
    codes: [],
    story: [],
    shared_today: false,
    giveaway_entered: false,
    demo: false,
  });

  test("today's goal only during the festival", () => {
    expect(todaysGoal(null)).toBeNull();
    expect(todaysGoal(state(0))).toBeNull();
    expect(todaysGoal(state(3))?.day).toBe(3);
    expect(todaysGoal(state(6))).toBeNull();
  });

  test("sponsor logos come from the team's fake sponsors", () => {
    expect(sponsorLogo("ridr")).toBe("/sponsors/ridr.webp");
    expect(sponsorLogo("beach-please")).toBe("/bplogo.svg");
  });
});
