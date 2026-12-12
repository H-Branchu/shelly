import { STORAGE_PREFIX } from "../api";

/**
 * The last place the phone knew you were, so an SOS can still say where you
 * are when GPS can't get a fix in time (dense crowd, weak phone, indoors).
 * It stays on the phone (logout wipes it) and only leaves with an SOS.
 */
export const LAST_LOCATION_KEY = `${STORAGE_PREFIX}alerts.lastLocation`;

/** Older than this, it's more likely to mislead your crew than help them. */
export const LAST_LOCATION_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export type Fix = { latitude: number; longitude: number; accuracy_m: number; at: number };

type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

export function rememberFix(storage: KeyValueStore, fix: Fix): void {
  storage.setItem(LAST_LOCATION_KEY, JSON.stringify(fix));
}

export function lastFix(storage: KeyValueStore, now: number): Fix | null {
  try {
    const fix = JSON.parse(storage.getItem(LAST_LOCATION_KEY) ?? "null") as Fix | null;
    if (
      !fix ||
      typeof fix.latitude !== "number" ||
      typeof fix.longitude !== "number" ||
      typeof fix.at !== "number" ||
      now - fix.at > LAST_LOCATION_MAX_AGE_MS
    ) {
      return null;
    }
    return fix;
  } catch {
    return null;
  }
}
