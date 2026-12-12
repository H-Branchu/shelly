import { describe, expect, test } from "bun:test";
import {
  BUFF_DURATION_MS,
  CRASH_DURATION_MS,
  evaluateAvatarState,
  MIN_HEALTH_FLOOR,
  SURVIVAL_THRESHOLD,
  type FestivalVitalsInput,
} from "../src/shelly/avatarEngine";

const BASE_NOW = 1_700_000_000_000;

function baseInput(overrides: Partial<FestivalVitalsInput> = {}): FestivalVitalsInput {
  return {
    uvIndex: 7,
    uvExposureMinutes: 15,
    inShade: false,
    waterPurchases: 2,
    minutesSinceLastWater: 20,
    foodPurchasesRecent: 1,
    crewSplitMinutes: 0,
    energyDrinkAtMs: null,
    alcoholDrinkAtMs: null,
    nowMs: BASE_NOW,
    ...overrides,
  };
}

describe("dynamic avatar state engine", () => {
  test("thriving baseline stays idle and eligible for early ticket access", () => {
    const res = evaluateAvatarState(baseInput());
    expect(res.baseState).toBe("idle");
    expect(res.isAlive).toBe(true);
    expect(res.aboveThreshold).toBe(true);
    expect(res.earlyTicketEligible).toBe(true);
    expect(res.healthPercent).toBeGreaterThanOrEqual(SURVIVAL_THRESHOLD);
  });

  test("sunburn: turns sunburnt after prolonged UV exposure without shade, cleared by shade", () => {
    const burnt = evaluateAvatarState(baseInput({ uvIndex: 8, uvExposureMinutes: 50, inShade: false }));
    expect(burnt.baseState).toBe("sunburnt");
    expect(burnt.conditions).toContain("sunburnt");

    const shaded = evaluateAvatarState(baseInput({ uvIndex: 8, uvExposureMinutes: 50, inShade: true }));
    expect(shaded.baseState).toBe("idle");
    expect(shaded.conditions).not.toContain("sunburnt");
  });

  test("dehydration: turns dry when water purchases drop or too long without water", () => {
    const noWater = evaluateAvatarState(baseInput({ waterPurchases: 0 }));
    expect(noWater.baseState).toBe("dry");
    expect(noWater.conditions).toContain("dehydrated");

    const staleWater = evaluateAvatarState(baseInput({ minutesSinceLastWater: 95 }));
    expect(staleWater.baseState).toBe("dry");
  });

  test("food reaction: turns fat/stuffed after 3+ food purchases", () => {
    const stuffed = evaluateAvatarState(baseInput({ foodPurchasesRecent: 3 }));
    expect(stuffed.baseState).toBe("fat");
    expect(stuffed.conditions).toContain("stuffed");
  });

  test("crew separation: turns sad if group members split up > 30 minutes", () => {
    const ok = evaluateAvatarState(baseInput({ crewSplitMinutes: 30 }));
    expect(ok.baseState).toBe("idle");

    const split = evaluateAvatarState(baseInput({ crewSplitMinutes: 31 }));
    expect(split.baseState).toBe("sad");
    expect(split.conditions).toContain("crew_split");
  });

  test("energy drink: 1h hyper wings buff followed by 15m sleepy crash nerf", () => {
    const drinkAt = BASE_NOW;

    // During 1h buff (e.g. 20 min in)
    const duringBuff = evaluateAvatarState(
      baseInput({ energyDrinkAtMs: drinkAt, nowMs: drinkAt + 20 * 60_000 }),
    );
    expect(duringBuff.baseState).toBe("hyper");
    expect(duringBuff.activeBuffs).toContain("energy_boost");
    expect(duringBuff.buffRemainingMin).toBe(40);

    // During 15m crash (e.g. 65 min in)
    const duringCrash = evaluateAvatarState(
      baseInput({ energyDrinkAtMs: drinkAt, nowMs: drinkAt + BUFF_DURATION_MS + 5 * 60_000 }),
    );
    expect(duringCrash.baseState).toBe("sleepy");
    expect(duringCrash.activeNerfs).toContain("energy_crash");
    expect(duringCrash.crashRemainingMin).toBe(10);

    // After 75m crash ends
    const recovered = evaluateAvatarState(
      baseInput({ energyDrinkAtMs: drinkAt, nowMs: drinkAt + BUFF_DURATION_MS + CRASH_DURATION_MS + 1000 }),
    );
    expect(recovered.activeBuffs).toHaveLength(0);
    expect(recovered.activeNerfs).toHaveLength(0);
    expect(recovered.baseState).toBe("idle");
  });

  test("alcohol: 1h buzz followed by 15m crash nerf", () => {
    const drinkAt = BASE_NOW;

    const buzz = evaluateAvatarState(
      baseInput({ alcoholDrinkAtMs: drinkAt, nowMs: drinkAt + 15 * 60_000 }),
    );
    expect(buzz.baseState).toBe("drunk");
    expect(buzz.activeBuffs).toContain("alcohol_buzz");

    const crash = evaluateAvatarState(
      baseInput({ alcoholDrinkAtMs: drinkAt, nowMs: drinkAt + BUFF_DURATION_MS + 5 * 60_000 }),
    );
    expect(crash.baseState).toBe("sleepy");
    expect(crash.activeNerfs).toContain("alcohol_crash");
  });

  test("survival threshold: Shelly can never die even under worst conditions, but loses early ticket eligibility", () => {
    const worst = evaluateAvatarState(
      baseInput({
        uvIndex: 10,
        uvExposureMinutes: 120,
        inShade: false,
        waterPurchases: 0,
        minutesSinceLastWater: 240,
        foodPurchasesRecent: 4,
        crewSplitMinutes: 90,
        energyDrinkAtMs: BASE_NOW,
        alcoholDrinkAtMs: BASE_NOW,
        nowMs: BASE_NOW + BUFF_DURATION_MS + 5 * 60_000,
      }),
    );

    expect(worst.isAlive).toBe(true);
    expect(worst.healthPercent).toBeGreaterThanOrEqual(MIN_HEALTH_FLOOR);
    expect(worst.baseState).toBe("low_health");
    expect(worst.aboveThreshold).toBe(false);
    expect(worst.earlyTicketEligible).toBe(false);
  });
});
