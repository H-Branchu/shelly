import { STORAGE_PREFIX } from "./api";

/**
 * The festival clock: real time plus an offset the god panel can set for
 * everyone. Anything about "what time is it at the festival" (avatar decay,
 * time of day, Wrapped) reads this instead of Date.now().
 *
 * Server timestamps (a friend's last fix) stay in real time, so freshness
 * checks keep comparing real with real. Use `shiftToFestival` only to display
 * them.
 *
 * Cached on the device (logout wipes it), so an offline restart keeps the time
 * the phone last saw.
 */
const KEY = `${STORAGE_PREFIX}clockOffset`;

function readOffset(): number {
  try {
    const n = Number(localStorage.getItem(KEY));
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

let offsetMs = readOffset();
let version = 0;
const listeners = new Set<() => void>();

export function festivalNow(): number {
  return Date.now() + offsetMs;
}

export function festivalDate(): Date {
  return new Date(festivalNow());
}

export function clockOffset(): number {
  return offsetMs;
}

export function setClockOffset(next: number): void {
  if (next === offsetMs) return;
  offsetMs = next;
  version += 1;
  try {
    if (next === 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, String(next));
  } catch {
    // Storage full/blocked: the clock still works from memory.
  }
  listeners.forEach((l) => l());
}

/** Re-read the cache after logout wiped it, so the next user starts on real time. */
export function resetClock(): void {
  setClockOffset(0);
}

export function subscribeClock(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function clockVersion(): number {
  return version;
}

/** A real-time instant (e.g. a server timestamp) as it reads on the festival clock. */
export function shiftToFestival(at: string | number | Date): Date {
  return new Date(new Date(at).getTime() + offsetMs);
}
