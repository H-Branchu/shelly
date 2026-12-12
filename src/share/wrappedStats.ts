import type { UserStats } from "../api";
import type { WrappedStats } from "./types";

/**
 * Wrapped reads the same numbers as the realtime stats table (POST/GET
 * /api/stats): steps, sleep and water synced from the phone. The table is
 * opt-in, but `/stats/me` is always private to the owner, so Wrapped works
 * whether or not the user shared their stats with everyone.
 */

/**
 * The backend answers zeros for "never synced", and nobody walks 0 steps at a
 * festival, so a 0 is treated as missing: the slide then says "no data yet"
 * instead of bragging about a fake zero.
 */
const positive = (n: number | null | undefined): number | null =>
  typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null;

export function buildWrappedStats({
  displayName,
  liveSteps,
  synced,
}: {
  displayName: string | null;
  /** Today's count straight from the phone (may be ahead of the last sync). */
  liveSteps: number | null;
  synced: UserStats | null;
}): WrappedStats {
  const steps = [positive(liveSteps), positive(synced?.steps)].filter((n) => n !== null);
  return {
    displayName,
    personal: {
      steps: steps.length ? Math.max(...steps) : null,
      waterMl: positive(synced?.water_ml),
      sleepHours: positive(synced?.sleep_hours),
    },
    // The avatar engine keeps no history yet, so Shelly's festival numbers stay
    // honest nulls until it does.
    mascot: { lowestHealth: null, sunburns: null, daysAlive: null },
  };
}
