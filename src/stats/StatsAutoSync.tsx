import { useEffect, useRef } from "react";
import { getSteps, startTracking } from "tauri-plugin-steps-api";
import { api, wristbandApi, type StatsUpdate } from "../api";
import { useAuth } from "../auth/AuthContext";
import { usePermissions } from "../permissions/PermissionsContext";
import { queryPhoneActivity } from "../phoneActivity";
import { setSleepHours } from "../shelly/sleepSignal";
import {
  buildStatsUpdate,
  SLEEP_WINDOW_MS,
  sleepFromActivity,
  SYNC_INTERVAL_MS,
  type StatsSources,
} from "./autoSync";

/**
 * Quietly keeps the server's copy of this user's stats fresh once the
 * onboarding checklist is done: steps from the phone's health data, sleep
 * estimated from screen-off time, water, drinks and food from the wristband. It renders nothing
 * and asks nothing; each source only runs if its permission was granted, and
 * every failure is swallowed (no signal is normal at a festival), the next tick
 * retries. Who sees the numbers is still decided by the consent switch.
 */
export function StatsAutoSync() {
  const { user, online } = useAuth();
  const { android, done, states } = usePermissions();
  const last = useRef<StatsUpdate | null>(null);

  const stepsOn = android && states.steps === "granted";
  const sleepOn = android && states.phoneActivity === "granted";

  useEffect(() => {
    // A different account on the same phone must not inherit "already sent".
    last.current = null;
  }, [user?.id]);

  useEffect(() => {
    if (!user || !online || !done) return;

    let stopped = false;

    const readSteps = async (): Promise<number | null> => {
      if (!stepsOn) return null;
      try {
        await startTracking(); // idempotent; also covers a fresh app start
        return (await getSteps()).steps;
      } catch {
        return null;
      }
    };

    const readSleep = async (): Promise<number | null> => {
      if (!sleepOn) return null;
      try {
        const now = Date.now();
        return sleepFromActivity(await queryPhoneActivity(now - SLEEP_WINDOW_MS, now));
      } catch {
        return null;
      }
    };

    const readWristband = async () => {
      try {
        return await wristbandApi.me();
      } catch {
        return null; // no wristband linked yet, or no signal
      }
    };

    const tick = async () => {
      const [steps, sleepHours, band] = await Promise.all([readSteps(), readSleep(), readWristband()]);
      if (stopped) return;
      // Shelly reads last night's sleep from the phone, signal or not.
      if (sleepHours !== null) setSleepHours(sleepHours, Date.now());
      const sources: StatsSources = {
        steps,
        sleepHours,
        waterMl: band?.water_ml ?? null,
        energyDrinks: band?.energy_drinks ?? null,
        alcoholicDrinks: band?.alcoholic_drinks ?? null,
        alcoholUnits: band?.alcohol_units ?? null,
        foodItems: band?.food_items ?? null,
      };
      const update = buildStatsUpdate(sources, last.current);
      if (!update) return;
      try {
        await api.pushStats(update);
        last.current = { ...last.current, ...update };
      } catch {
        // Offline or a blip: last stays as it was, so the next tick resends.
      }
    };

    void tick();
    const id = window.setInterval(() => void tick(), SYNC_INTERVAL_MS);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  }, [user, online, done, stepsOn, sleepOn]);

  return null;
}
