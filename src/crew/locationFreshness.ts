/** Freshness rules for shared crew locations, kept free of React for tests. */

/** Older than this, a dot is drawn as "last seen", never as a live position. */
export const STALE_AFTER_MS = 5 * 60_000;

/** True when a friend's fix is too old to present as a live position. */
export function isStale(updatedAt: string, now: number = Date.now()): boolean {
  const ts = Date.parse(updatedAt);
  if (Number.isNaN(ts)) return true;
  return now - ts > STALE_AFTER_MS;
}
