import { describe, expect, test } from "bun:test";
import { nextPollDelay } from "../src/wristband/poll";

// [TEST 3.4] the app retries with backoff when the server is down, and recovers.
describe("nextPollDelay", () => {
  test("polls every few seconds while things work", () => {
    expect(nextPollDelay(0)).toBe(4_000);
  });

  test("backs off when refreshes fail", () => {
    expect([1, 2, 3].map((f) => nextPollDelay(f))).toEqual([
      8_000, 16_000, 32_000,
    ]);
  });

  test("never waits more than a minute", () => {
    expect(nextPollDelay(10)).toBe(60_000);
    expect(nextPollDelay(1000)).toBe(60_000);
  });

  test("back to normal after a success", () => {
    expect(nextPollDelay(0)).toBe(nextPollDelay(-1));
  });
});
