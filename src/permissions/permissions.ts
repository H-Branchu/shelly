import { isTauri } from "@tauri-apps/api/core";
import { requestPermission as requestStepsPermission, startTracking } from "tauri-plugin-steps-api";
import { api, STORAGE_PREFIX } from "../api";
import { checkLocationPermission, requestLocationPermission } from "../location";
import { checkNotificationPermission, ensureNotificationPermission } from "../notifications";
import { checkPhoneActivityAccess, openPhoneActivityAccessSettings } from "../phoneActivity";

export type PermissionId =
  | "location"
  | "notifications"
  | "steps"
  | "phoneActivity"
  | "statsTable";

export type PermissionState = "pending" | "granted" | "denied";

export type PermissionsMap = Record<PermissionId, PermissionState>;

export const PERMISSION_IDS: readonly PermissionId[] = [
  "location",
  "notifications",
  "steps",
  "phoneActivity",
  "statsTable",
];

/** Stored under the `shelly.` prefix so logout wipes it automatically. */
export const PERMISSIONS_DONE_KEY = `${STORAGE_PREFIX}permissionsDone`;

export function isAndroidTauri(): boolean {
  if (!isTauri()) return false;
  if (typeof navigator === "undefined") return false;
  return /android/i.test(navigator.userAgent);
}

export function isChecklistDone(): boolean {
  try {
    return localStorage.getItem(PERMISSIONS_DONE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markChecklistDone(done: boolean): void {
  try {
    if (done) localStorage.setItem(PERMISSIONS_DONE_KEY, "1");
    else localStorage.removeItem(PERMISSIONS_DONE_KEY);
  } catch {
    // Storage unavailable (private mode / tests without storage).
  }
}

/**
 * The checklist answers are cached too: on web the sensor items are simulated
 * toggles with no OS to ask afterwards, so without this the Settings summary
 * would read "Pending" for everything after every reload.
 */
export const PERMISSIONS_STATE_KEY = `${STORAGE_PREFIX}permissionsState`;

export function loadPermissionStates(): PermissionsMap {
  const states = initialPermissions();
  try {
    const raw = localStorage.getItem(PERMISSIONS_STATE_KEY);
    if (!raw) return states;
    const saved = JSON.parse(raw) as Partial<Record<PermissionId, PermissionState>>;
    for (const id of PERMISSION_IDS) {
      const value = saved[id];
      if (value === "granted" || value === "denied" || value === "pending") {
        states[id] = value;
      }
    }
  } catch {
    // Corrupt or unavailable storage: fall back to a fresh checklist.
  }
  return states;
}

export function savePermissionStates(states: PermissionsMap): void {
  try {
    localStorage.setItem(PERMISSIONS_STATE_KEY, JSON.stringify(states));
  } catch {
    // Storage unavailable; the current session still works.
  }
}

export function initialPermissions(): PermissionsMap {
  return {
    location: "pending",
    notifications: "pending",
    steps: "pending",
    phoneActivity: "pending",
    statsTable: "pending",
  };
}

/**
 * Every permission in the checklist must be granted before the user can proceed.
 * On Android, each item reflects real OS/backend permission state.
 * On Web/Desktop, sensor items are consistent checklist toggles while statsTable
 * still updates backend consent.
 */
export function canCompleteChecklist(states: PermissionsMap): boolean {
  return PERMISSION_IDS.every((id) => states[id] === "granted");
}

/** Probe current permission states without triggering OS prompts. */
export type ProbedPermissions = Omit<PermissionsMap, "statsTable"> & {
  /** null when the consent check could not reach the server (no signal). */
  statsTable: PermissionState | null;
};

export async function probePermissions(android: boolean): Promise<ProbedPermissions> {
  const next: ProbedPermissions = { ...initialPermissions(), statsTable: null };

  // Stats consent is real on both Android and Web.
  try {
    const res = await api.statsConsent();
    next.statsTable = res.shared ? "granted" : "pending";
  } catch {
    // Offline or unreachable: report "unknown" instead of pretending the user
    // never opted in, so a cached consent survives a flaky festival network.
  }

  if (!android) {
    return next;
  }

  const [loc, notif, phone] = await Promise.allSettled([
    checkLocationPermission(),
    checkNotificationPermission(),
    checkPhoneActivityAccess(),
  ]);

  if (loc.status === "fulfilled" && loc.value === true) {
    next.location = "granted";
  }
  if (notif.status === "fulfilled" && notif.value === true) {
    next.notifications = "granted";
  }
  if (phone.status === "fulfilled") {
    if (phone.value.status === "granted") next.phoneActivity = "granted";
    else if (phone.value.status === "denied") next.phoneActivity = "denied";
  }

  return next;
}

/**
 * Request (or on web, check off) a single permission item.
 * Returns the new state for that item.
 */
export async function grantPermission(
  id: PermissionId,
  android: boolean,
): Promise<PermissionState> {
  if (id === "statsTable") {
    const res = await api.setStatsConsent(true);
    return res.shared ? "granted" : "denied";
  }

  // On web/desktop, sensor permissions are simulated checkboxes to keep the
  // checklist modal consistent; real stats can be tweaked in Dev tools.
  if (!android) {
    return "granted";
  }

  switch (id) {
    case "location": {
      const ok = await requestLocationPermission();
      return ok ? "granted" : "denied";
    }
    case "notifications": {
      const ok = await ensureNotificationPermission();
      return ok ? "granted" : "denied";
    }
    case "steps": {
      // The plugin resolves whether the OS actually granted Health Connect /
      // HealthKit access; starting the tracker without it would silently show
      // 0 steps while the checklist claims the permission is fine.
      const granted = await requestStepsPermission();
      if (!granted) return "denied";
      await startTracking();
      return "granted";
    }
    case "phoneActivity": {
      const current = await checkPhoneActivityAccess();
      if (current.status === "granted") return "granted";
      await openPhoneActivityAccessSettings();
      const after = await checkPhoneActivityAccess();
      return after.status === "granted" ? "granted" : "denied";
    }
  }
}
