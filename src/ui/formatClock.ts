import type { Lang } from "../auth/i18n";

/** "HH:MM", 24-hour, zero-padded: the same clock the festival schedule uses. */
export function formatClock(date: Date, lang: Lang): string {
  return date.toLocaleTimeString(lang === "ro" ? "ro-RO" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

/** Milliseconds until the next minute starts, so the clock ticks exactly on :00. */
export function msUntilNextMinute(now: Date): number {
  return 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds());
}
