import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

export interface StepsReading {
  /** Steps since local midnight. */
  steps: number;
  /** Window start, RFC 3339. */
  start: string;
  /** Window end (time of the read), RFC 3339. */
  end: string;
  /** "health-connect" | "healthkit" */
  source: string;
}

/** Steps are refreshed every 5 minutes while tracking is on. */
export const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

/** Today's step count (cached up to 5 minutes). */
export const getSteps = () => invoke<StepsReading>("plugin:steps|get_steps");

/** Start the 5-minute refresh loop; reads immediately. Idempotent. */
export const startTracking = () => invoke<void>("plugin:steps|start_tracking");

export const stopTracking = () => invoke<void>("plugin:steps|stop_tracking");

/** Ask the OS for step-read access. Resolves to whether it was granted. */
export const requestPermission = () =>
  invoke<boolean>("plugin:steps|request_permission");

/** Called on every refresh (every 5 minutes) while tracking. */
export const onStepsUpdated = (
  cb: (reading: StepsReading) => void,
): Promise<UnlistenFn> =>
  listen<StepsReading>("steps://updated", (e) => cb(e.payload));

export const onStepsError = (cb: (message: string) => void): Promise<UnlistenFn> =>
  listen<string>("steps://error", (e) => cb(e.payload));
