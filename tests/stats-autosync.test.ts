import { describe, expect, test } from "bun:test";
import { buildStatsUpdate, estimateSleepHours } from "../src/stats/autoSync";

const H = 3_600_000;
const off = (startH: number, endH: number) => ({
  startMs: startH * H,
  endMs: endH * H,
  state: "non_interactive" as const,
});

describe("estimateSleepHours", () => {
  test("takes the longest screen-off stretch", () => {
    expect(estimateSleepHours([off(1, 2), off(3, 10.5), off(12, 13)])).toBe(7.5);
  });

  test("joins intervals that touch", () => {
    expect(estimateSleepHours([off(0, 3), off(3, 7)])).toBe(7);
  });

  test("an unknown or screen-on stretch breaks the run", () => {
    const intervals = [
      off(0, 3),
      { startMs: 3 * H, endMs: 4 * H, state: "unknown" as const },
      off(4, 6),
    ];
    expect(estimateSleepHours(intervals)).toBe(3);
  });

  test("no screen-off time means no estimate, not zero", () => {
    expect(estimateSleepHours([])).toBeNull();
    expect(
      estimateSleepHours([{ startMs: 0, endMs: H, state: "interactive" }]),
    ).toBeNull();
  });
});

describe("buildStatsUpdate", () => {
  test("sends only what the phone knows", () => {
    expect(buildStatsUpdate({ steps: 1200, sleepHours: null, waterMl: null }, null)).toEqual({
      steps: 1200,
    });
  });

  test("never sends zero steps, but does send zero water", () => {
    expect(buildStatsUpdate({ steps: 0, sleepHours: null, waterMl: 0 }, null)).toEqual({
      water_ml: 0,
    });
  });

  test("skips a repeat of the last successful sync", () => {
    const sources = { steps: 500, sleepHours: 6.5, waterMl: 750 };
    const first = buildStatsUpdate(sources, null);
    expect(first).toEqual({ steps: 500, sleep_hours: 6.5, water_ml: 750 });
    expect(buildStatsUpdate(sources, first)).toBeNull();
    expect(buildStatsUpdate({ ...sources, steps: 600 }, first)).toEqual({
      steps: 600,
      sleep_hours: 6.5,
      water_ml: 750,
    });
  });

  test("nothing to send when no source answered", () => {
    expect(buildStatsUpdate({ steps: null, sleepHours: null, waterMl: null }, null)).toBeNull();
  });
});
