import { isTauri } from "@tauri-apps/api/core";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import { api, type NotificationItem } from "./api";

/** Check whether notification permission is already granted without prompting. */
export async function checkNotificationPermission(): Promise<boolean> {
  try {
    if (isTauri()) {
      return await isPermissionGranted();
    }
    if (typeof window !== "undefined" && "Notification" in window) {
      return Notification.permission === "granted";
    }
  } catch {
    // Unsupported or blocked.
  }
  return false;
}

/** Ask for notification permission. Call from a click so browsers allow the prompt. */
export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    if (isTauri()) {
      if (await isPermissionGranted()) return true;
      return (await requestPermission()) === "granted";
    }

    if (typeof window !== "undefined" && "Notification" in window) {
      let permission = Notification.permission;
      if (permission === "default") {
        permission = await Notification.requestPermission();
      }
      return permission === "granted";
    }
  } catch {
    // Unsupported, blocked by the OS, or denied.
  }
  return false;
}

export async function showNotification(title: string, body: string): Promise<void> {
  try {
    if (isTauri()) {
      let granted = await isPermissionGranted();
      if (!granted) {
        granted = (await requestPermission()) === "granted";
      }
      if (granted) {
        sendNotification({ title, body });
      }
      return;
    }

    // Browsers only allow the prompt during a user gesture, so a background
    // poll never prompts here; `ensureNotificationPermission` does that on click.
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      new Notification(title, { body });
    }
  } catch {
    // Showing a system notification is best-effort: the in-app list still shows it.
  }
}

export function startNotificationPolling(
  clientId: string,
  onNotification?: (item: NotificationItem) => void,
  intervalMs = 5000,
): () => void {
  let active = true;
  let inFlight = false;

  const poll = async () => {
    const id = clientId.trim();
    if (!active || inFlight || !id) return;
    inFlight = true;
    try {
      const pending = await api.pollNotifications(id);
      for (const item of pending) {
        if (!active) break;
        // Update the UI even if the system notification itself fails.
        onNotification?.(item);
        await showNotification(item.title, item.body);
      }
    } catch {
      // Ignore transient polling errors (e.g. offline/festival wifi).
    } finally {
      inFlight = false;
    }
  };

  // Defer the first poll by one task: React StrictMode mounts, cleans up and
  // mounts effects again, and an immediate request could claim notifications
  // for the throwaway mount that then get dropped.
  const initial = window.setTimeout(() => void poll(), 0);
  const timer = window.setInterval(() => void poll(), intervalMs);

  return () => {
    active = false;
    window.clearTimeout(initial);
    window.clearInterval(timer);
  };
}
