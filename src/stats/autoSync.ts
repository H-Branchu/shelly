import type { StatsUpdate } from "../api";
import type { ActivityInterval, ActivityResult } from "../phoneActivity";

/** How often the phone re-reads its sensors and tells the server. */
export const SYNC_INTERVAL_MS = 5 * 60 * 1000;

/** The look-back window for sleep: the last night plus a bit of the day before. */
export const SLEEP_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Screen-off gaps shorter than this between two intervals still count as one stretch. */
const MERGE_GAP_MS = 60 * 1000;

/**
 * Sleep is not a sensor, so it is estimated: the longest unbroken stretch with
 * the screen off (nobody is scrolling while they sleep). `unknown` stretches
 * break it, because we can't claim sleep we didn't observe. Returns hours with
 * one decimal, or null when there is no screen-off time at all, so a phone that
 * can't tell never zeroes out a number the server already has.
 */
export function estimateSleepHours(intervals: ActivityInterval[]): number | null {
  const off = intervals
    .filter((i) => i.state === "non_interactive" && i.endMs > i.startMs)
    .sort((a, b) => a.startMs - b.startMs);

  let longest = 0;
  let runStart = 0;
  let runEnd = 0;
  for (const i of off) {
    if (runEnd > 0 && i.startMs - runEnd <= MERGE_GAP_MS) {
      runEnd = Math.max(runEnd, i.endMs);
    } else {
      longest = Math.max(longest, runEnd - runStart);
      runStart = i.startMs;
      runEnd = i.endMs;
    }
  }
  longest = Math.max(longest, runEnd - runStart);

  if (longest <= 0) return null;
  const hours = Math.round((longest / 3_600_000) * 10) / 10;
  return Math.min(24, hours);
}

export function sleepFromActivity(result: ActivityResult | null): number | null {
  if (!result || (result.status !== "available" && result.status !== "partial")) return null;
  return estimateSleepHours(result.intervals);
}

/** What each source could read right now; null means "this phone can't tell". */
export type StatsSources = {
  steps: number | null;
  sleepHours: number | null;
  waterMl: number | null;
  /** The rest come from the wristband's totals for today. */
  energyDrinks?: number | null;
  alcoholicDrinks?: number | null;
  alcoholUnits?: number | null;
  foodItems?: number | null;
};

/**
 * Only the fields we really have go to the server (it keeps the rest), and
 * nothing is sent when it would repeat the last successful sync.
 */
export function buildStatsUpdate(sources: StatsSources, last: StatsUpdate | null): StatsUpdate | null {
  const update: StatsUpdate = {};
  if (sources.steps !== null && sources.steps > 0) update.steps = Math.round(sources.steps);
  if (sources.sleepHours !== null) update.sleep_hours = sources.sleepHours;
  if (sources.waterMl !== null && sources.waterMl >= 0) update.water_ml = Math.round(sources.waterMl);
  // Zero is a real answer for these: nothing bought yet today.
  const count = (v: number | null | undefined) => (v != null && v >= 0 ? Math.round(v) : null);
  const energy = count(sources.energyDrinks);
  const alcohol = count(sources.alcoholicDrinks);
  const food = count(sources.foodItems);
  if (energy !== null) update.energy_drinks = energy;
  if (alcohol !== null) update.alcoholic_drinks = alcohol;
  if (food !== null) update.food_items = food;
  if (sources.alcoholUnits != null && sources.alcoholUnits >= 0) {
    update.alcohol_units = Math.round(sources.alcoholUnits * 10) / 10;
  }

  const changed = (Object.keys(update) as (keyof StatsUpdate)[]).some((k) => update[k] !== last?.[k]);
  return changed ? update : null;
}
