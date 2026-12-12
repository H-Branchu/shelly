/**
 * Battery Status API bridge.
 *
 * `navigator.getBattery()` is not in the standard TypeScript DOM lib and is not
 * implemented everywhere: Chromium (including the Android WebView Tauri uses)
 * and desktop Chromium have it; Firefox and iOS Safari do not. Callers must
 * treat an unsupported browser as normal and fall back to manual logging.
 */

export type BatterySnapshot = {
  level: number;
  charging: boolean;
};

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

type NavigatorWithBattery = Navigator & {
  getBattery?: () => Promise<BatteryManagerLike>;
};

/** Clamp and round, so a weird 1.2 level can never become 120%. */
export function toLevel(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.max(0, Math.min(100, Math.round(level * 100)));
}

export function batteryTone(level: number): "high" | "medium" | "low" {
  if (level >= 50) return "high";
  if (level >= 20) return "medium";
  return "low";
}

export function batterySupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof (navigator as NavigatorWithBattery).getBattery === "function"
  );
}

async function manager(): Promise<BatteryManagerLike> {
  const nav = navigator as NavigatorWithBattery;
  if (typeof nav.getBattery !== "function") {
    throw new Error("Battery status is not supported in this browser");
  }
  return nav.getBattery();
}

export async function getBatterySnapshot(): Promise<BatterySnapshot> {
  const battery = await manager();
  return { level: toLevel(battery.level), charging: battery.charging };
}

/**
 * Subscribe to live battery updates. Resolves with a stop function; if the
 * caller stops before `getBattery()` settles, listeners are never attached.
 */
export async function watchBattery(
  onUpdate: (snapshot: BatterySnapshot) => void,
  onError: (error: Error) => void = () => {},
): Promise<() => void> {
  let battery: BatteryManagerLike;
  try {
    battery = await manager();
  } catch (error) {
    onError(error instanceof Error ? error : new Error(String(error)));
    return () => {};
  }

  let stopped = false;
  const sync = () => {
    if (!stopped) onUpdate({ level: toLevel(battery.level), charging: battery.charging });
  };
  const stop = () => {
    if (stopped) return;
    stopped = true;
    battery.removeEventListener("levelchange", sync);
    battery.removeEventListener("chargingchange", sync);
  };

  // The manager can settle after the component unmounted; the stop function
  // returned to a disposed caller detaches immediately.
  sync();
  battery.addEventListener("levelchange", sync);
  battery.addEventListener("chargingchange", sync);
  return stop;
}
