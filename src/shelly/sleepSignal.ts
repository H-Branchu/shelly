import { STORAGE_PREFIX } from "../api";

/**
 * Last night's sleep as the phone estimated it (screen-off time, see
 * src/stats/autoSync.ts), kept on the phone so Shelly can get sleepy offline.
 * Cached under `shelly.` like everything else, so logout wipes it.
 */
const KEY = `${STORAGE_PREFIX}sleepLastNight`;

/** An estimate older than this is about a night that's long gone. */
export const SLEEP_SIGNAL_TTL_MS = 18 * 60 * 60 * 1000;

type Stored = { hours: number; at: number };

function read(): Stored | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Stored>;
    return typeof v.hours === "number" && typeof v.at === "number" ? { hours: v.hours, at: v.at } : null;
  } catch {
    return null;
  }
}

let current: Stored | null = read();
const listeners = new Set<() => void>();

/** Hours slept last night, or null when the phone can't tell (or it's stale). */
export function sleepHoursAt(nowMs: number, stored: Stored | null = current): number | null {
  if (!stored) return null;
  const age = nowMs - stored.at;
  if (age < 0 || age > SLEEP_SIGNAL_TTL_MS) return null;
  return stored.hours;
}

export function getSleepSignal(): Stored | null {
  return current;
}

export function setSleepHours(hours: number, nowMs: number): void {
  if (!Number.isFinite(hours) || hours < 0) return;
  const next = { hours: Math.min(24, hours), at: nowMs };
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full/blocked: Shelly still uses it from memory.
  }
  listeners.forEach((l) => l());
}

export function subscribeSleepSignal(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
