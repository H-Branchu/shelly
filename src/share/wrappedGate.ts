/**
 * Beach Please Wrapped only makes sense once the festival is over.
 *
 * Beach, Please! 2026 ran 8–12 July 2026 in Costinești (festival site), so
 * "after the festival" is the end of 12 July, local time (EEST, UTC+3).
 * Bump this when the next edition's dates are announced.
 */
export const FESTIVAL_END = new Date("2026-07-12T23:59:59+03:00");

/** Demo/dev switch so the slideshow can be shown before the festival ends. */
export const WRAPPED_PREVIEW =
  (import.meta.env?.VITE_WRAPPED_PREVIEW as string | undefined) === "1";

/**
 * `preview` unlocks Wrapped early; the app passes WRAPPED_PREVIEW, tests pass it
 * explicitly so the gate itself stays a pure function of the clock.
 */
export function isWrappedUnlocked(
  now: Date = new Date(),
  festivalEnd: Date = FESTIVAL_END,
  preview = WRAPPED_PREVIEW,
): boolean {
  return preview || now.getTime() > festivalEnd.getTime();
}
