import { describe, expect, test } from "bun:test";

// src/api.ts looks at `window` when it loads; tests have none.
(globalThis as { window?: unknown }).window ??= globalThis;
const { LAST_LOCATION_KEY, LAST_LOCATION_MAX_AGE_MS, lastFix, rememberFix } = await import(
  "../src/alerts/lastLocation"
);

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

const NOW = Date.parse("2026-07-03T22:00:00Z");
const fix = { latitude: 43.98765, longitude: 28.63421, accuracy_m: 25, at: NOW - 12 * 60_000 };

describe("last known location (for SOS when GPS fails)", () => {
  test("nothing remembered yet", () => {
    expect(lastFix(memoryStorage(), NOW)).toBeNull();
  });

  test("remembers the last fix with its time", () => {
    const storage = memoryStorage();
    rememberFix(storage, fix);
    expect(lastFix(storage, NOW)).toEqual(fix);
  });

  test("a newer fix replaces the older one", () => {
    const storage = memoryStorage();
    rememberFix(storage, fix);
    const newer = { ...fix, latitude: 44, at: NOW - 60_000 };
    rememberFix(storage, newer);
    expect(lastFix(storage, NOW)).toEqual(newer);
  });

  test("too old to help is ignored", () => {
    const storage = memoryStorage();
    rememberFix(storage, { ...fix, at: NOW - LAST_LOCATION_MAX_AGE_MS - 1 });
    expect(lastFix(storage, NOW)).toBeNull();
  });

  test("lives under the shelly. prefix, so logout wipes it", () => {
    expect(LAST_LOCATION_KEY.startsWith("shelly.")).toBe(true);
  });

  test("ignores corrupted or incomplete data", () => {
    const storage = memoryStorage();
    storage.setItem(LAST_LOCATION_KEY, "{oops");
    expect(lastFix(storage, NOW)).toBeNull();
    storage.setItem(LAST_LOCATION_KEY, JSON.stringify({ latitude: 1, at: NOW }));
    expect(lastFix(storage, NOW)).toBeNull();
  });
});
