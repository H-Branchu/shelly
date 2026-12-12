import { useSyncExternalStore } from "react";
import { STORAGE_PREFIX } from "../api";

/**
 * The story streak table, filled in on the phone the moment you share.
 *
 * The server still counts the real days and decides the giveaway. This is the
 * part you see: each share ticks a cell at once, even when the real festival
 * day is not running (before the festival, after it, or no crew yet), so the
 * table always reacts. It is stored per account under `shelly.` and wiped on logout.
 */
const keyFor = (userId: number) => `${STORAGE_PREFIX}storyShares.${userId}`;

/** Which day a share ticks. During the festival only today counts, once; outside it, the first empty day. */
export function nextFakeDay(
  currentDay: number,
  festivalDays: number,
  done: ReadonlySet<number>,
): number | null {
  if (currentDay >= 1 && currentDay <= festivalDays) return done.has(currentDay) ? null : currentDay;
  for (let d = 1; d <= festivalDays; d++) if (!done.has(d)) return d;
  return null;
}

/** The server's ticks plus the ones made here. */
export function mergeDays(server: boolean[], fake: ReadonlySet<number>): boolean[] {
  return server.map((done, i) => done || fake.has(i + 1));
}

/** My row of the server's table (what the server already counted), or nothing before it loads. */
export function myStoryDays(
  rewards: { story: { user_id: number; days: boolean[] }[] } | null,
  userId: number | undefined,
): boolean[] {
  return rewards?.story.find((m) => m.user_id === userId)?.days ?? [];
}

type Snapshot = { userId: number | null; days: ReadonlySet<number>; fresh: number | null };

const EMPTY: Snapshot = { userId: null, days: new Set(), fresh: null };
let snap: Snapshot = EMPTY;
const listeners = new Set<() => void>();
let freshTimer: number | undefined;

function emit(next: Snapshot) {
  snap = next;
  listeners.forEach((l) => l());
}

function load(userId: number): ReadonlySet<number> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(keyFor(userId)) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter((d): d is number => Number.isInteger(d)) : []);
  } catch {
    return new Set();
  }
}

/** Switch to this account's saved ticks (and drop the previous account's from memory). */
export function selectStoryUser(userId: number | null): void {
  if (snap.userId === userId) return;
  emit(userId === null ? EMPTY : { userId, days: load(userId), fresh: null });
}

/** Tick a day for the current account. Returns the day, or null when nothing was left to tick. */
export function recordStoryShare(currentDay: number, festivalDays: number, serverDays: boolean[] = []): number | null {
  if (snap.userId === null) return null;
  const done = new Set([...snap.days, ...serverDays.flatMap((d, i) => (d ? [i + 1] : []))]);
  const day = nextFakeDay(currentDay, festivalDays, done);
  if (day === null) return null;
  const days = new Set(snap.days).add(day);
  try {
    localStorage.setItem(keyFor(snap.userId), JSON.stringify([...days]));
  } catch {
    // Storage full/blocked: the tick still shows until the app closes.
  }
  window.clearTimeout(freshTimer);
  freshTimer = window.setTimeout(() => emit({ ...snap, fresh: null }), 1800);
  emit({ ...snap, days, fresh: day });
  return day;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The days ticked on this phone, and the one that was just ticked (for the pop animation). */
export function useStoryShares(): Snapshot {
  return useSyncExternalStore(subscribe, () => snap);
}
