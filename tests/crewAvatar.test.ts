import { beforeEach, describe, expect, test } from "bun:test";
import type { CrewAvatar } from "../src/api";
import {
  CREW_AVATAR_CACHE_KEY,
  liveServerEvaluation,
  liveSplitMinutes,
  mergeSharedVitals,
  readCachedCrewAvatar,
  SERVER_STATE_LIVE_MS,
  shouldReportVitals,
  stateToEvaluation,
  toVitalsReport,
  VITALS_MIN_GAP_MS,
  VITALS_REPORT_EVERY_MS,
  writeCachedCrewAvatar,
} from "../src/crew/crewAvatar";
import { crewStatsTotals } from "../src/stats/totals";

const store = new Map<string, string>();
(globalThis as { localStorage?: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as Storage;

const local = {
  uvIndex: 9,
  uvExposureMinutes: 60,
  inShade: false,
  waterPurchases: 0,
  minutesSinceLastWater: 120,
  foodPurchasesRecent: 0,
  crewSplitMinutes: 45, // the solo demo toggle
  energyDrinkAtMs: null,
  alcoholDrinkAtMs: null,
  alcoholDrinksRecent: 0,
  sleepHours: null as number | null,
  simOffsetMs: 0,
};

const NOW = Date.parse("2026-07-10T18:00:00Z");

function shared(over: Partial<CrewAvatar> = {}): CrewAvatar {
  return {
    vitals: {
      uv_index: 6,
      uv_exposure_minutes: 10,
      in_shade: true,
      water_purchases: 3,
      minutes_since_last_water: 15,
      food_recent: 1,
      energy_at_ms: 123,
      alcohol_at_ms: null,
      alcohol_recent: 3,
      sleep_hours: 2.5,
    },
    state: null,
    members_reporting: 3,
    crew_size: 3,
    crew_split_minutes: 0,
    apart_since: null,
    spread_m: 40,
    members_located: 3,
    totals: { steps: 0, water_ml: 0, members_counted: 0 },
    ...over,
  };
}

describe("mergeSharedVitals", () => {
  test("solo keeps the phone's own vitals, demo toggle included", () => {
    expect(mergeSharedVitals(local, null, NOW)).toEqual(local);
  });

  test("in a crew the shared average replaces the phone's own", () => {
    const out = mergeSharedVitals(local, shared(), NOW);
    expect(out.uvIndex).toBe(6);
    expect(out.inShade).toBe(true);
    expect(out.waterPurchases).toBe(3);
    expect(out.minutesSinceLastWater).toBe(15);
    expect(out.energyDrinkAtMs).toBe(123);
    expect(out.simOffsetMs).toBe(0); // phone-only fields survive
  });

  test("the apart timer comes from the crew, not the demo toggle", () => {
    expect(mergeSharedVitals(local, shared(), NOW).crewSplitMinutes).toBe(0);
    const apart = shared({ apart_since: new Date(NOW - 42 * 60_000).toISOString() });
    expect(mergeSharedVitals(local, apart, NOW).crewSplitMinutes).toBe(42);
  });

  test("no reports yet: own vitals, but the crew's timer", () => {
    const out = mergeSharedVitals(local, shared({ vitals: null }), NOW);
    expect(out.waterPurchases).toBe(0);
    expect(out.crewSplitMinutes).toBe(0);
  });
});

describe("liveSplitMinutes", () => {
  test("keeps counting from apart_since with no signal", () => {
    const s = shared({
      apart_since: new Date(NOW - 10 * 60_000).toISOString(),
      crew_split_minutes: 10,
    });
    expect(liveSplitMinutes(s, NOW)).toBe(10);
    expect(liveSplitMinutes(s, NOW + 25 * 60_000)).toBe(35); // offline, 25 min later
  });

  test("together is zero, and a clock behind the server never goes negative", () => {
    expect(liveSplitMinutes(shared(), NOW)).toBe(0);
    const s = shared({ apart_since: new Date(NOW + 60_000).toISOString() });
    expect(liveSplitMinutes(s, NOW)).toBe(0);
  });
});

describe("toVitalsReport", () => {
  test("maps names and clamps to the server's bounds", () => {
    const r = toVitalsReport({ ...local, uvIndex: 40, waterPurchases: 2.6, energyDrinkAtMs: 5 });
    expect(r).toEqual({
      uv_index: 15,
      uv_exposure_minutes: 60,
      in_shade: false,
      water_purchases: 3,
      minutes_since_last_water: 120,
      food_recent: 0,
      energy_at_ms: 5,
      alcohol_at_ms: null,
      alcohol_recent: 0,
      sleep_hours: null,
    });
  });

  test("sends sleep to one decimal and caps the drink count", () => {
    const r = toVitalsReport({ ...local, sleepHours: 3.456, alcoholDrinksRecent: 400 });
    expect(r.sleep_hours).toBe(3.5);
    expect(r.alcohol_recent).toBe(100);
  });
});

describe("mergeSharedVitals: sleep and drinks", () => {
  test("the crew's short night and drink count are drawn", () => {
    const out = mergeSharedVitals(local, shared(), NOW);
    expect(out.sleepHours).toBe(2.5);
    expect(out.alcoholDrinksRecent).toBe(3);
  });

  test("a server on an older build keeps the phone's own", () => {
    const old = shared();
    const { alcohol_recent: _a, sleep_hours: _s, ...vitals } = old.vitals!;
    const out = mergeSharedVitals(
      { ...local, sleepHours: 6, alcoholDrinksRecent: 1 },
      { ...old, vitals: vitals as typeof old.vitals },
      NOW,
    );
    expect(out.sleepHours).toBe(6);
    expect(out.alcoholDrinksRecent).toBe(1);
  });
});

describe("shouldReportVitals", () => {
  const r = toVitalsReport(local);
  const key = JSON.stringify(r);

  test("first report goes right away", () => {
    expect(shouldReportVitals(null, r, NOW)).toBe(true);
  });

  test("unchanged waits for the regular report", () => {
    const last = { at: NOW, key };
    expect(shouldReportVitals(last, r, NOW + VITALS_MIN_GAP_MS)).toBe(false);
    expect(shouldReportVitals(last, r, NOW + VITALS_REPORT_EVERY_MS)).toBe(true);
  });

  test("a change goes soon, but not instantly", () => {
    const changed = { ...r, water_purchases: r.water_purchases + 1 };
    const last = { at: NOW, key };
    expect(shouldReportVitals(last, changed, NOW + 1_000)).toBe(false);
    expect(shouldReportVitals(last, changed, NOW + VITALS_MIN_GAP_MS)).toBe(true);
  });
});

describe("cache", () => {
  beforeEach(() => store.clear());

  test("round-trips under the shelly. prefix and clears", () => {
    expect(CREW_AVATAR_CACHE_KEY.startsWith("shelly.")).toBe(true);
    expect(readCachedCrewAvatar()).toBeNull();
    writeCachedCrewAvatar(shared());
    expect(readCachedCrewAvatar()).toEqual(shared());
    writeCachedCrewAvatar(null);
    expect(readCachedCrewAvatar()).toBeNull();
  });

  test("garbage in storage reads as no cache", () => {
    store.set(CREW_AVATAR_CACHE_KEY, "{not json");
    expect(readCachedCrewAvatar()).toBeNull();
  });
});

describe("crewStatsTotals", () => {
  test("sums steps and water over the visible rows", () => {
    expect(crewStatsTotals([])).toMatchObject({ steps: 0, water_ml: 0 });
    expect(
      crewStatsTotals([
        { steps: 1_000, water_ml: 500 },
        { steps: 9_000, water_ml: 2_000 },
      ]),
    ).toMatchObject({ steps: 10_000, water_ml: 2_500 });
  });

  test("sums drinks and food too, rows that lack them count as zero", () => {
    expect(
      crewStatsTotals([
        { energy_drinks: 1, alcoholic_drinks: 2, alcohol_units: 2.8, food_items: 1 },
        { energy_drinks: 2, alcoholic_drinks: 1, alcohol_units: 1.4, steps: 5 },
      ]),
    ).toEqual({
      steps: 5,
      water_ml: 0,
      energy_drinks: 3,
      alcoholic_drinks: 3,
      alcohol_units: 4.2,
      food_items: 1,
    });
  });
});

describe("server state", () => {
  const state = {
    base_state: "sad",
    health_percent: 76,
    above_threshold: true,
    early_ticket_eligible: true,
    active_buffs: [],
    active_nerfs: [],
    conditions: ["crew_split"],
    buff_remaining_min: null,
    crash_remaining_min: null,
    status_code: "crew_split",
  };

  test("maps to the phone's evaluation shape", () => {
    expect(stateToEvaluation(state)).toEqual({
      baseState: "sad",
      healthPercent: 76,
      isAlive: true,
      aboveThreshold: true,
      earlyTicketEligible: true,
      activeBuffs: [],
      activeNerfs: [],
      conditions: ["crew_split"],
      buffRemainingMin: null,
      crashRemainingMin: null,
      statusCode: "crew_split",
    });
  });

  test("is drawn only while fresh, else the phone works it out", () => {
    const s = shared({ state });
    expect(liveServerEvaluation(s, NOW, NOW)?.statusCode).toBe("crew_split");
    expect(liveServerEvaluation(s, NOW, NOW + SERVER_STATE_LIVE_MS + 1)).toBeNull();
    expect(liveServerEvaluation(s, null, NOW)).toBeNull(); // cache only, never fetched
    expect(liveServerEvaluation(shared({ state: null }), NOW, NOW)).toBeNull();
    expect(liveServerEvaluation(null, NOW, NOW)).toBeNull();
  });
});
