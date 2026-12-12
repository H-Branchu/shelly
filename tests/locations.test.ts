import { describe, expect, test } from "bun:test";
import { isStale, STALE_AFTER_MS } from "../src/crew/locationFreshness";

describe("crew location freshness", () => {
  const now = Date.parse("2026-07-09T22:00:00Z");

  test("a recent fix is live", () => {
    expect(isStale(new Date(now - 60_000).toISOString(), now)).toBe(false);
  });

  test("a fix older than the stale window is shown as last seen", () => {
    expect(isStale(new Date(now - STALE_AFTER_MS - 1).toISOString(), now)).toBe(true);
  });

  test("unparseable timestamps are never presented as live", () => {
    expect(isStale("not-a-date", now)).toBe(true);
  });
});
