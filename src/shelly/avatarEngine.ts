import type { ShellyBaseState } from "./types";

/**
 * Dynamic avatar state & survival threshold rules for Shelly.
 *
 * Rules:
 * - Sunburn: prolonged UV exposure (>= 45m at UV >= 6) without shade -> sunburnt.
 * - Dehydration: no water or >= 90m since last water -> dry.
 * - Food reaction: >= 3 recent food purchases -> fat (triggers burp action).
 * - Crew separation: group split > 30 minutes -> sad.
 * - Energy drink / Alcohol: 60-minute buff/buzz followed by a 15-minute crash nerf.
 * - Survival threshold: Shelly can NEVER die (clamped to MIN_HEALTH_FLOOR = 5),
 *   but health must stay >= SURVIVAL_THRESHOLD (60%) for early ticket access.
 */

export const SURVIVAL_THRESHOLD = 60;
export const MIN_HEALTH_FLOOR = 5;
export const BUFF_DURATION_MS = 60 * 60 * 1000; // 1 hour
export const CRASH_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export type ActiveBuff = "energy_boost" | "alcohol_buzz";
export type ActiveNerf = "energy_crash" | "alcohol_crash";
export type ActiveCondition = "sunburnt" | "dehydrated" | "stuffed" | "crew_split";

export interface FestivalVitalsInput {
  uvIndex: number;
  uvExposureMinutes: number;
  inShade: boolean;
  waterPurchases: number;
  minutesSinceLastWater: number;
  foodPurchasesRecent: number;
  crewSplitMinutes: number;
  energyDrinkAtMs: number | null;
  alcoholDrinkAtMs: number | null;
  nowMs: number;
  everDroppedBelowThreshold?: boolean;
}

export interface AvatarEvaluation {
  baseState: ShellyBaseState;
  healthPercent: number;
  isAlive: true;
  aboveThreshold: boolean;
  earlyTicketEligible: boolean;
  activeBuffs: ActiveBuff[];
  activeNerfs: ActiveNerf[];
  conditions: ActiveCondition[];
  buffRemainingMin: number | null;
  crashRemainingMin: number | null;
  /** Gen Z vibe line explaining Shelly's current mood. */
  statusCode:
    | "hyper_wings"
    | "energy_crash"
    | "alcohol_buzz"
    | "alcohol_crash"
    | "low_health"
    | "sunburnt"
    | "dehydrated"
    | "crew_split"
    | "stuffed"
    | "thriving";
}

function drinkPhase(
  consumedAtMs: number | null,
  nowMs: number,
): { phase: "none" | "buff" | "crash"; remainingMin: number } {
  if (consumedAtMs === null) return { phase: "none", remainingMin: 0 };
  const elapsed = nowMs - consumedAtMs;
  if (elapsed < 0) return { phase: "none", remainingMin: 0 };
  if (elapsed < BUFF_DURATION_MS) {
    return {
      phase: "buff",
      remainingMin: Math.max(1, Math.ceil((BUFF_DURATION_MS - elapsed) / 60_000)),
    };
  }
  if (elapsed < BUFF_DURATION_MS + CRASH_DURATION_MS) {
    return {
      phase: "crash",
      remainingMin: Math.max(
        1,
        Math.ceil((BUFF_DURATION_MS + CRASH_DURATION_MS - elapsed) / 60_000),
      ),
    };
  }
  return { phase: "none", remainingMin: 0 };
}

export function evaluateAvatarState(input: FestivalVitalsInput): AvatarEvaluation {
  let health = 92;
  const conditions: ActiveCondition[] = [];
  const activeBuffs: ActiveBuff[] = [];
  const activeNerfs: ActiveNerf[] = [];

  // 1. Sunburn: prolonged high UV without shade
  const isSunburnt =
    input.uvIndex >= 6 && input.uvExposureMinutes >= 45 && !input.inShade;
  if (isSunburnt) {
    conditions.push("sunburnt");
    health -= 22;
  }

  // 2. Dehydration: low/missing water purchases
  const isDehydrated =
    input.waterPurchases <= 0 || input.minutesSinceLastWater >= 90;
  if (isDehydrated) {
    conditions.push("dehydrated");
    health -= 24;
  } else {
    health += Math.min(8, input.waterPurchases * 2);
  }

  // 3. Food reaction: multiple recent food purchases
  const isStuffed = input.foodPurchasesRecent >= 3;
  if (isStuffed) {
    conditions.push("stuffed");
    health -= 6;
  }

  // 4. Crew separation: split up > 30 minutes
  const isCrewSplit = input.crewSplitMinutes > 30;
  if (isCrewSplit) {
    conditions.push("crew_split");
    health -= 20;
  }

  // 5. Energy drink: 1h wings boost, then 15m crash
  const energy = drinkPhase(input.energyDrinkAtMs, input.nowMs);
  if (energy.phase === "buff") {
    activeBuffs.push("energy_boost");
    health += 15;
  } else if (energy.phase === "crash") {
    activeNerfs.push("energy_crash");
    health -= 18;
  }

  // 6. Alcohol: 1h buzz, then 15m crash
  const alcohol = drinkPhase(input.alcoholDrinkAtMs, input.nowMs);
  if (alcohol.phase === "buff") {
    activeBuffs.push("alcohol_buzz");
    health += 6;
  } else if (alcohol.phase === "crash") {
    activeNerfs.push("alcohol_crash");
    health -= 15;
  }

  // Survival floor: Shelly can NEVER die (clamped between 5% and 100%).
  const healthPercent = Math.max(MIN_HEALTH_FLOOR, Math.min(100, Math.round(health)));
  const aboveThreshold = healthPercent >= SURVIVAL_THRESHOLD;
  const earlyTicketEligible =
    aboveThreshold && !(input.everDroppedBelowThreshold ?? false);

  let baseState: ShellyBaseState = "idle";
  let statusCode: AvatarEvaluation["statusCode"] = "thriving";

  if (healthPercent < 25) {
    baseState = "low_health";
    statusCode = "low_health";
  } else if (energy.phase === "buff") {
    baseState = "hyper";
    statusCode = "hyper_wings";
  } else if (alcohol.phase === "buff") {
    baseState = "drunk";
    statusCode = "alcohol_buzz";
  } else if (energy.phase === "crash") {
    baseState = "sleepy";
    statusCode = "energy_crash";
  } else if (alcohol.phase === "crash") {
    baseState = "sleepy";
    statusCode = "alcohol_crash";
  } else if (isSunburnt) {
    baseState = "sunburnt";
    statusCode = "sunburnt";
  } else if (isDehydrated) {
    baseState = "dry";
    statusCode = "dehydrated";
  } else if (isCrewSplit) {
    baseState = "sad";
    statusCode = "crew_split";
  } else if (isStuffed) {
    baseState = "fat";
    statusCode = "stuffed";
  }

  const buffRemainingMin =
    energy.phase === "buff"
      ? energy.remainingMin
      : alcohol.phase === "buff"
        ? alcohol.remainingMin
        : null;

  const crashRemainingMin =
    energy.phase === "crash"
      ? energy.remainingMin
      : alcohol.phase === "crash"
        ? alcohol.remainingMin
        : null;

  return {
    baseState,
    healthPercent,
    isAlive: true,
    aboveThreshold,
    earlyTicketEligible,
    activeBuffs,
    activeNerfs,
    conditions,
    buffRemainingMin,
    crashRemainingMin,
    statusCode,
  };
}
