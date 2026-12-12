/**
 * Beach Please Wrapped only makes sense once the festival is over.
 * TODO(product): confirm the real last day of the festival (end of day, local time).
 */
export const FESTIVAL_END = new Date("2027-08-15T23:59:59+03:00");

/**
 * `preview` is the demo/dev switch (VITE_WRAPPED_PREVIEW=1) so the slideshow
 * can be shown at the pitch long before the festival ends.
 */
export function isWrappedUnlocked(
  now: Date = new Date(),
  festivalEnd: Date = FESTIVAL_END,
  preview = false,
): boolean {
  return preview || now.getTime() > festivalEnd.getTime();
}
