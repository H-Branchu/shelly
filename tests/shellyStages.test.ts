import { beforeEach, describe, expect, test } from "bun:test";

// src/api.ts looks at `window`/`localStorage` when it loads; tests have none.
(globalThis as { window?: unknown }).window ??= globalThis;

const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as Storage;

const { ALCOHOL_WINDOW_MS, evaluateAvatarState, recentDrinks } = await import("../src/shelly/avatarEngine");
const { SLEEP_SIGNAL_TTL_MS, getSleepSignal, setSleepHours, sleepHoursAt } = await import(
  "../src/shelly/sleepSignal"
);
const { transitionAction } = await import("../src/shelly/transitions");
const { SHELLY_ACTIONS, SHELLY_STATES } = await import("../src/shelly/types");

type Status = ReturnType<typeof evaluateAvatarState>["statusCode"];

const NOW = 1_783_000_000_000;
const calm = {
  uvIndex: 5,
  uvExposureMinutes: 10,
  inShade: false,
  waterPurchases: 2,
  minutesSinceLastWater: 20,
  foodPurchasesRecent: 0,
  crewSplitMinutes: 0,
  energyDrinkAtMs: null,
  alcoholDrinkAtMs: null,
  nowMs: NOW,
};

describe("recentDrinks", () => {
  test("counts only the last two hours, never the future", () => {
    const drinks = [NOW - ALCOHOL_WINDOW_MS - 1, NOW - 60 * 60_000, NOW - 1, NOW + 5_000];
    expect(recentDrinks(drinks, NOW)).toBe(2);
    expect(recentDrinks([], NOW)).toBe(0);
  });
});

describe("sleep signal", () => {
  beforeEach(() => store.clear());

  test("fresh estimates count, stale or future ones don't", () => {
    expect(sleepHoursAt(NOW, { hours: 3, at: NOW - 60_000 })).toBe(3);
    expect(sleepHoursAt(NOW, { hours: 3, at: NOW - SLEEP_SIGNAL_TTL_MS - 1 })).toBeNull();
    expect(sleepHoursAt(NOW, { hours: 3, at: NOW + 60_000 })).toBeNull();
    expect(sleepHoursAt(NOW, null)).toBeNull();
  });

  test("is cached under the shelly. prefix so logout wipes it", () => {
    setSleepHours(30, NOW);
    expect(getSleepSignal()).toEqual({ hours: 24, at: NOW });
    expect(store.has("shelly.sleepLastNight")).toBe(true);
    setSleepHours(Number.NaN, NOW + 1);
    expect(getSleepSignal()?.at).toBe(NOW);
  });
});

describe("transitionAction", () => {
  const cases: [Status, Status, string | null][] = [
    ["thriving", "sunburnt", "get_burnt"],
    ["thriving", "sleep_deprived", "become_sleepy"],
    ["hyper_wings", "energy_crash", "become_sleepy"],
    ["alcohol_buzz", "too_drunk", "get_dizzy"],
    ["dehydrated", "low_health", "get_dizzy"],
    ["thriving", "alcohol_buzz", "drink_potion"],
    ["thriving", "hyper_wings", "energy_boost"],
    ["thriving", "stuffed", "burp"],
    ["dehydrated", "thriving", "drink_water"],
    ["thriving", "dehydrated", null],
    ["thriving", "crew_split", null],
    ["sunburnt", "sunburnt", null],
  ];
  for (const [prev, next, want] of cases) {
    test(`${prev} -> ${next}`, () => expect(transitionAction(prev, next)).toBe(want as never));
  }
});

/**
 * The studio's poses and animations should all show up from real stats. Each
 * pose needs inputs that reach it, and each action a stage change (or a tap).
 */
describe("every studio animation is reachable from a stat", () => {
  const reach: Record<string, Partial<typeof calm> & { alcoholDrinksRecent?: number; sleepHours?: number }> = {
    idle: {},
    sunburnt: { uvIndex: 9, uvExposureMinutes: 60 },
    sleepy: { sleepHours: 2 },
    sad: { crewSplitMinutes: 45 },
    dry: { waterPurchases: 0 },
    fat: { foodPurchasesRecent: 3 },
    low_health: { uvIndex: 9, uvExposureMinutes: 60, waterPurchases: 0, crewSplitMinutes: 45, sleepHours: 1 },
    drunk: { alcoholDrinkAtMs: NOW - 60_000 },
    hyper: { energyDrinkAtMs: NOW - 60_000 },
  };

  for (const state of SHELLY_STATES) {
    test(`pose ${state.id}`, () => {
      expect(reach[state.id]).toBeDefined();
      expect(evaluateAvatarState({ ...calm, ...reach[state.id] }).baseState).toBe(state.id);
    });
  }

  test("each action plays on some stage change or purchase", () => {
    const statuses: Status[] = [
      "thriving", "hyper_wings", "energy_crash", "alcohol_buzz", "alcohol_crash", "too_drunk",
      "sleep_deprived", "low_health", "sunburnt", "dehydrated", "crew_split", "stuffed",
    ];
    const played = new Set<string>(["eat_food"]); // a 1st or 2nd food purchase
    for (const a of statuses) for (const b of statuses) {
      const action = transitionAction(a, b);
      if (action) played.add(action);
    }
    expect(SHELLY_ACTIONS.map((a) => a.id).filter((id) => !played.has(id))).toEqual([]);
  });
});
