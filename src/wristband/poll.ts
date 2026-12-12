/**
 * How long to wait before the next refresh. Festival signal is bad: when our
 * server can't be reached we back off (4 s, 8 s, 16 s... up to a minute) instead
 * of hammering it, and go back to normal as soon as a refresh works.
 */
export function nextPollDelay(
  failures: number,
  baseMs = 4_000,
  maxMs = 60_000,
): number {
  if (failures <= 0) return baseMs;
  return Math.min(baseMs * 2 ** failures, maxMs);
}
