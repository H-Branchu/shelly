/**
 * The big number on a Wrapped slide counts up from zero, Spotify style.
 * These are the pure parts: split "41,072" / "6.5h" / "2.4 L" / "96%" into a
 * number and its suffix, and print the number part-way through the count
 * with the same decimals and thousands commas as the final text.
 */

export type Countable = { value: number; decimals: number; grouped: boolean; suffix: string };

/** Null when the text does not start with a number (a display name, say): that one is spelled out instead. */
export function parseCountable(text: string): Countable | null {
  const m = /^(\d[\d,]*(?:\.\d+)?)(.*)$/.exec(text);
  if (!m) return null;
  const digits = m[1];
  const value = Number(digits.replace(/,/g, ""));
  if (!Number.isFinite(value)) return null;
  return {
    value,
    decimals: (digits.split(".")[1] ?? "").length,
    grouped: digits.includes(","),
    suffix: m[2],
  };
}

/** Ease out: fast at first, settling gently on the final number. */
export function easeOutCubic(p: number): number {
  const t = Math.min(1, Math.max(0, p));
  return 1 - (1 - t) ** 3;
}

/** The text to show `p` (0 to 1) of the way through the count. At 1 it is exactly the final text. */
export function countText(c: Countable, p: number): string {
  const n = c.value * easeOutCubic(p);
  const shown = n.toLocaleString("en-US", {
    minimumFractionDigits: c.decimals,
    maximumFractionDigits: c.decimals,
    useGrouping: c.grouped,
  });
  return shown + c.suffix;
}
