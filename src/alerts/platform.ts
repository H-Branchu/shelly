import { isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { getCurrentLocation } from "../location";

/** A random id for an alert (crypto.randomUUID isn't available on plain-http pages). */
export function newAlertId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export type Where = { latitude: number; longitude: number; accuracy_m: number };

/**
 * Where you are right now, or null. Capped at a few seconds: an SOS must not
 * wait for GPS, it goes without a location instead.
 */
export async function locate(timeoutMs = 4000): Promise<Where | null> {
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs));
  const fix = getCurrentLocation({ enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 })
    .then((l) => ({ latitude: l.latitude, longitude: l.longitude, accuracy_m: l.accuracy }))
    .catch(() => null);
  return Promise.race([fix, timeout]);
}

export function mapsLink(where: Where): string {
  return `https://maps.google.com/?q=${where.latitude.toFixed(5)},${where.longitude.toFixed(5)}`;
}

/**
 * SMS link with the text filled in; the person picks who gets it (we don't
 * store phone numbers). `?&body=` is the form both Android and iOS accept.
 */
export function smsLink(text: string): string {
  return `sms:?&body=${encodeURIComponent(text)}`;
}

async function openExternal(url: string): Promise<void> {
  if (isTauri()) {
    await openUrl(url);
  } else {
    window.location.href = url;
  }
}

/** SMS often gets through at festivals when mobile data doesn't. */
export const openSms = (text: string) => openExternal(smsLink(text));
export const callEmergency = () => openExternal("tel:112");

/** In a browser, notifications need one tap to allow; the Tauri app asks by itself. */
export function notificationsNeedPermission(): boolean {
  return !isTauri() && typeof Notification !== "undefined" && Notification.permission === "default";
}
