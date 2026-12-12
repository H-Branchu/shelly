import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import { api, type NotificationItem } from "./api";

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function showNotification(title: string, body: string): Promise<void> {
  if (isTauriRuntime()) {
    let granted = await isPermissionGranted();
    if (!granted) {
      const permission = await requestPermission();
      granted = permission === "granted";
    }
    if (granted) {
      sendNotification({ title, body });
    }
    return;
  }

  if (typeof window !== "undefined" && "Notification" in window) {
    let permission = Notification.permission;
    if (permission === "default") {
      permission = await Notification.requestPermission();
    }
    if (permission === "granted") {
      new Notification(title, { body });
    }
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
    if (!active || inFlight || !clientId.trim()) return;
    inFlight = true;
    try {
      const pending = await api.pollNotifications(clientId.trim());
      for (const item of pending) {
        if (!active) break;
        await showNotification(item.title, item.body);
        onNotification?.(item);
      }
    } catch {
      // Ignore transient polling errors (e.g. offline/festival wifi).
    } finally {
      inFlight = false;
    }
  };

  void poll();
  const timer = window.setInterval(() => {
    void poll();
  }, intervalMs);

  return () => {
    active = false;
    window.clearInterval(timer);
  };
}
