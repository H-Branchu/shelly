import { beforeEach, describe, expect, test } from "bun:test";

// src/api.ts looks at `window`/`localStorage` when it loads; tests have none.
const store = new Map<string, string>();
(globalThis as { window?: unknown }).window ??= globalThis;
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  get length() {
    return store.size;
  },
  key: (i: number) => [...store.keys()][i] ?? null,
};
Object.defineProperty(globalThis.localStorage, "__keys", { get: () => [...store.keys()] });

const clock = await import("../src/clock");
const { applyPins, getPins, setPins } = await import("../src/god/pins");
const { playPurchases, registerPurchaseHandlers } = await import("../src/god/purchases");
const { isGodRoute } = await import("../src/god/route");
const { gpsToMapPoint, mapPointToGps } = await import("../src/map/festivalData");
const { timeOfDayNow } = await import("../src/shelly/timeOfDay");
const { evaluateAvatarState } = await import("../src/shelly/avatarEngine");

beforeEach(() => {
  store.clear();
  clock.resetClock();
  setPins({});
});

describe("festival clock", () => {
  test("is real time until an offset is set", () => {
    expect(Math.abs(clock.festivalNow() - Date.now())).toBeLessThan(50);
    clock.setClockOffset(3_600_000);
    expect(clock.festivalNow() - Date.now()).toBeGreaterThan(3_599_000);
  });

  test("notifies subscribers only when the offset actually changes", () => {
    let calls = 0;
    const off = clock.subscribeClock(() => calls++);
    clock.setClockOffset(1000);
    clock.setClockOffset(1000);
    clock.setClockOffset(0);
    off();
    expect(calls).toBe(2);
  });

  test("is cached for an offline restart and cleared at 0", () => {
    clock.setClockOffset(5000);
    expect(store.get("shelly.clockOffset")).toBe("5000");
    clock.setClockOffset(0);
    expect(store.has("shelly.clockOffset")).toBe(false);
  });

  test("shifts real timestamps for display only", () => {
    clock.setClockOffset(3_600_000);
    const shifted = clock.shiftToFestival("2026-07-10T10:00:00Z");
    expect(shifted.toISOString()).toBe("2026-07-10T11:00:00.000Z");
  });

  test("drives the time-of-day backdrop", () => {
    const noon = new Date();
    noon.setHours(12, 0, 0, 0);
    clock.setClockOffset(noon.getTime() - Date.now());
    expect(timeOfDayNow(clock.festivalDate())).toBe("day");
    clock.setClockOffset(noon.getTime() - Date.now() + 10 * 3_600_000);
    expect(timeOfDayNow(clock.festivalDate())).toBe("night");
  });
});

describe("pins", () => {
  const base = {
    uvIndex: 8,
    uvExposureMinutes: 15,
    inShade: false,
    waterPurchases: 2,
    minutesSinceLastWater: 25,
    foodPurchasesRecent: 1,
    crewSplitMinutes: 0,
    sleepHours: null as number | null,
  };

  test("a pinned short night makes Shelly sleepy", () => {
    const pinned = applyPins(base, { sleep_hours: 2 });
    expect(pinned.sleepHours).toBe(2);
    const ev = evaluateAvatarState({ ...pinned, nowMs: 0, energyDrinkAtMs: null, alcoholDrinkAtMs: null });
    expect(ev.statusCode).toBe("sleep_deprived");
    expect(ev.baseState).toBe("sleepy");
  });

  test("only pinned fields replace the phone's own values", () => {
    const out = applyPins(base, { uv_exposure_minutes: 60, in_shade: true });
    expect(out.uvExposureMinutes).toBe(60);
    expect(out.inShade).toBe(true);
    expect(out.uvIndex).toBe(8);
  });

  test("a pinned zero is still a pin", () => {
    expect(applyPins(base, { water_purchases: 0 }).waterPurchases).toBe(0);
  });

  test("pinned vitals drive the avatar", () => {
    const pinned = applyPins(base, { minutes_since_last_water: 120 });
    const ev = evaluateAvatarState({ ...pinned, nowMs: 0, energyDrinkAtMs: null, alcoholDrinkAtMs: null });
    expect(ev.conditions).toContain("dehydrated");
  });

  test("are cached and wiped when cleared", () => {
    setPins({ steps: 9 });
    expect(getPins()).toEqual({ steps: 9 });
    expect(store.get("shelly.godPins")).toBe('{"steps":9}');
    setPins({});
    expect(store.has("shelly.godPins")).toBe(false);
  });
});

describe("purchases from the server", () => {
  test("are not marked played when nobody can play them", () => {
    expect(playPurchases([{ id: 1, kind: "water" }])).toEqual([]);
  });

  test("play in order through the avatar handlers", () => {
    const seen: string[] = [];
    const off = registerPurchaseHandlers({
      water: () => seen.push("water"),
      food: () => seen.push("food"),
      energy: () => seen.push("energy"),
      alcohol: () => seen.push("alcohol"),
    });
    expect(
      playPurchases([
        { id: 4, kind: "food" },
        { id: 5, kind: "water" },
      ]),
    ).toEqual([4, 5]);
    expect(seen).toEqual(["food", "water"]);
    off();
  });
});

describe("map projection inverse", () => {
  test("round-trips GPS through the SVG space", () => {
    const { lat, lon } = { lat: 43.9637, lon: 28.6412 };
    const p = gpsToMapPoint(lat, lon);
    const back = mapPointToGps(p.x, p.y);
    expect(back.lat).toBeCloseTo(lat, 4);
    expect(back.lon).toBeCloseTo(lon, 4);
  });
});

describe("god route", () => {
  test("matches the hash and the query switch only", () => {
    expect(isGodRoute({ hash: "#/god", search: "" })).toBe(true);
    expect(isGodRoute({ hash: "", search: "?god=1" })).toBe(true);
    expect(isGodRoute({ hash: "#/godzilla", search: "" })).toBe(false);
    expect(isGodRoute({ hash: "", search: "?god=0" })).toBe(false);
    expect(isGodRoute({ hash: "", search: "" })).toBe(false);
  });
});
