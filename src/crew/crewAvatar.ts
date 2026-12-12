import { STORAGE_PREFIX, type AvatarVitalsReport, type CrewAvatar, type ShellyState } from "../api";
import type { AvatarEvaluation } from "../shelly/avatarEngine";
import type { ShellyBaseState } from "../shelly/types";

/**
 * The crew's shared Shelly (#38), the pure part: what the phone reports, and
 * how the server's crew average becomes the input the avatar engine draws.
 *
 * Offline-first: the last answer is cached under `shelly.` (logout wipes it),
 * and the "crew apart" timer is an absolute time (`apart_since`), so the
 * minutes keep counting on a phone with no signal.
 */

export const CREW_AVATAR_CACHE_KEY = `${STORAGE_PREFIX}crewAvatar`;

/**
 * The server's answer is drawn as is while it is this fresh. Older (no signal),
 * the phone works Shelly out itself from the cached crew numbers, so buffs run
 * out and the apart timer keeps counting offline.
 */
export const SERVER_STATE_LIVE_MS = 60_000;

/** A regular report this often even if nothing changed (server freshness is 2 h). */
export const VITALS_REPORT_EVERY_MS = 4 * 60_000;
/** A real change is sent sooner, but not on every render. */
export const VITALS_MIN_GAP_MS = 5_000;

/** The vitals fields the crew shares (a subset of the phone's own vitals). */
export type SharedVitalsFields = {
  uvIndex: number;
  uvExposureMinutes: number;
  inShade: boolean;
  waterPurchases: number;
  minutesSinceLastWater: number;
  foodPurchasesRecent: number;
  crewSplitMinutes: number;
  energyDrinkAtMs: number | null;
  alcoholDrinkAtMs: number | null;
  alcoholDrinksRecent: number;
  sleepHours: number | null;
};

/** The phone's own vitals in the shape the server stores (clamped to its bounds). */
export function toVitalsReport(v: SharedVitalsFields): AvatarVitalsReport {
  const whole = (n: number, max: number) => Math.max(0, Math.min(max, Math.round(n)));
  return {
    uv_index: Math.max(0, Math.min(15, v.uvIndex)),
    uv_exposure_minutes: whole(v.uvExposureMinutes, 100_000),
    in_shade: v.inShade,
    water_purchases: whole(v.waterPurchases, 1_000),
    minutes_since_last_water: whole(v.minutesSinceLastWater, 100_000),
    food_recent: whole(v.foodPurchasesRecent, 1_000),
    energy_at_ms: v.energyDrinkAtMs === null ? null : Math.max(0, Math.round(v.energyDrinkAtMs)),
    alcohol_at_ms: v.alcoholDrinkAtMs === null ? null : Math.max(0, Math.round(v.alcoholDrinkAtMs)),
    alcohol_recent: whole(v.alcoholDrinksRecent, 100),
    sleep_hours:
      v.sleepHours === null ? null : Math.round(Math.max(0, Math.min(24, v.sleepHours)) * 10) / 10,
  };
}

/** Minutes the crew has been apart, worked out from `apart_since` at `nowMs`. */
export function liveSplitMinutes(shared: CrewAvatar, nowMs: number): number {
  if (!shared.apart_since) return 0;
  const since = Date.parse(shared.apart_since);
  if (Number.isNaN(since)) return shared.crew_split_minutes;
  return Math.max(0, Math.floor((nowMs - since) / 60_000));
}

/**
 * What the avatar engine draws: the crew average when there is one, with the
 * crew apart timer from live locations. Solo (no crew answer yet), the phone's
 * own vitals are used as they are, demo toggle included.
 */
export function mergeSharedVitals<T extends SharedVitalsFields>(
  local: T,
  shared: CrewAvatar | null,
  nowMs: number,
): T {
  if (!shared) return local;
  const v = shared.vitals;
  return {
    ...local,
    ...(v && {
      uvIndex: v.uv_index,
      uvExposureMinutes: v.uv_exposure_minutes,
      inShade: v.in_shade,
      waterPurchases: v.water_purchases,
      minutesSinceLastWater: v.minutes_since_last_water,
      foodPurchasesRecent: v.food_recent,
      energyDrinkAtMs: v.energy_at_ms,
      alcoholDrinkAtMs: v.alcohol_at_ms,
      // A server on an older build sends neither: keep the phone's own.
      alcoholDrinksRecent: v.alcohol_recent ?? local.alcoholDrinksRecent,
      sleepHours: v.sleep_hours === undefined ? local.sleepHours : v.sleep_hours,
    }),
    crewSplitMinutes: liveSplitMinutes(shared, nowMs),
  };
}

export type LastVitalsReport = { at: number; key: string } | null;

/** Whether to send the phone's vitals now, given the last report that got through. */
export function shouldReportVitals(
  last: LastVitalsReport,
  report: AvatarVitalsReport,
  now: number,
): boolean {
  if (last === null) return true;
  const since = now - last.at;
  if (since >= VITALS_REPORT_EVERY_MS) return true;
  return since >= VITALS_MIN_GAP_MS && JSON.stringify(report) !== last.key;
}

export function readCachedCrewAvatar(): CrewAvatar | null {
  try {
    const raw = localStorage.getItem(CREW_AVATAR_CACHE_KEY);
    return raw ? (JSON.parse(raw) as CrewAvatar) : null;
  } catch {
    return null;
  }
}

export function writeCachedCrewAvatar(value: CrewAvatar | null): void {
  try {
    if (value) localStorage.setItem(CREW_AVATAR_CACHE_KEY, JSON.stringify(value));
    else localStorage.removeItem(CREW_AVATAR_CACHE_KEY);
  } catch {
    // Storage full/blocked: the in-memory copy still draws Shelly.
  }
}

/** The server's state in the phone's AvatarEvaluation shape. */
export function stateToEvaluation(state: ShellyState): AvatarEvaluation {
  return {
    baseState: state.base_state as ShellyBaseState,
    healthPercent: state.health_percent,
    isAlive: true,
    aboveThreshold: state.above_threshold,
    earlyTicketEligible: state.early_ticket_eligible,
    activeBuffs: state.active_buffs as AvatarEvaluation["activeBuffs"],
    activeNerfs: state.active_nerfs as AvatarEvaluation["activeNerfs"],
    conditions: state.conditions as AvatarEvaluation["conditions"],
    buffRemainingMin: state.buff_remaining_min,
    crashRemainingMin: state.crash_remaining_min,
    statusCode: state.status_code as AvatarEvaluation["statusCode"],
  };
}

/** The server's state while it is fresh, else null (draw from the local engine). */
export function liveServerEvaluation(
  shared: CrewAvatar | null,
  fetchedAt: number | null,
  nowMs: number,
): AvatarEvaluation | null {
  if (!shared?.state || fetchedAt === null) return null;
  if (nowMs - fetchedAt > SERVER_STATE_LIVE_MS) return null;
  return stateToEvaluation(shared.state);
}
