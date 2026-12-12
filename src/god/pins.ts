import type { GodPins } from "../api";
import { STORAGE_PREFIX } from "../api";

/**
 * Values the god panel pinned on this user. They are applied on top of the
 * phone's own vitals until the operator clears them, and are cached like
 * everything else so an offline restart looks the same. Nothing in the UI says
 * where they came from.
 */
const KEY = `${STORAGE_PREFIX}godPins`;

function read(): GodPins {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as GodPins;
  } catch {
    return {};
  }
}

let pins: GodPins = read();
const listeners = new Set<() => void>();

export function getPins(): GodPins {
  return pins;
}

export function setPins(next: GodPins): void {
  if (JSON.stringify(next) === JSON.stringify(pins)) return;
  pins = next;
  try {
    if (Object.keys(next).length === 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full/blocked: pins still apply from memory.
  }
  listeners.forEach((l) => l());
}

export function subscribePins(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

type VitalsPinTarget = {
  uvIndex: number;
  uvExposureMinutes: number;
  inShade: boolean;
  waterPurchases: number;
  minutesSinceLastWater: number;
  foodPurchasesRecent: number;
  crewSplitMinutes: number;
  sleepHours: number | null;
};

/** The phone's own vitals with every pinned field replaced by the pinned value. */
export function applyPins<T extends VitalsPinTarget>(vitals: T, p: GodPins): T {
  return {
    ...vitals,
    uvIndex: p.uv_index ?? vitals.uvIndex,
    uvExposureMinutes: p.uv_exposure_minutes ?? vitals.uvExposureMinutes,
    inShade: p.in_shade ?? vitals.inShade,
    waterPurchases: p.water_purchases ?? vitals.waterPurchases,
    minutesSinceLastWater: p.minutes_since_last_water ?? vitals.minutesSinceLastWater,
    foodPurchasesRecent: p.food_recent ?? vitals.foodPurchasesRecent,
    crewSplitMinutes: p.crew_split_minutes ?? vitals.crewSplitMinutes,
    // The panel's sleep pin is the same number the stats table shows, so a
    // pinned short night makes Shelly sleepy too.
    sleepHours: p.sleep_hours ?? vitals.sleepHours,
  };
}
