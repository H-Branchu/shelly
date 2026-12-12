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
export async function probePermissions(android: boolean): Promise<PermissionsMap> {
  const next = initialPermissions();

  // Stats consent is real on both Android and Web.
  try {
    const res = await api.statsConsent();
    if (res.shared) next.statsTable = "granted";
  } catch {
    // Offline or unreachable: keep pending so the user can retry.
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
      await requestStepsPermission();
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
