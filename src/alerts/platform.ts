import { isTauri } from "@tauri-apps/api/core";
import { checkPermissions } from "@tauri-apps/plugin-geolocation";
import { openUrl } from "@tauri-apps/plugin-opener";
import { getCurrentLocation } from "../location";
import { lastFix, rememberFix, type Fix } from "./lastLocation";

/** A random id for an alert (crypto.randomUUID isn't available on plain-http pages). */
export function newAlertId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export type Where = Fix;

async function fix(highAccuracy: boolean, timeoutMs: number, maximumAge: number): Promise<Where | null> {
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs));
  const got = getCurrentLocation({ enableHighAccuracy: highAccuracy, timeout: timeoutMs, maximumAge })
    .then((l) => {
      const where = { latitude: l.latitude, longitude: l.longitude, accuracy_m: l.accuracy, at: l.timestamp || Date.now() };
      rememberFix(localStorage, where);
      return where;
    })
    .catch(() => null);
  return Promise.race([got, timeout]);
}

/**
 * Where you are for an SOS: a fresh fix if the phone gets one within a few
 * seconds (an SOS must not wait for GPS), otherwise the last place it knew.
 */
export async function locateForSos(timeoutMs = 4000): Promise<Where | null> {
  return (await fix(true, timeoutMs, 60_000)) ?? lastFix(localStorage, Date.now());
}

/** Has the person already allowed location? Never shows a prompt. */
async function locationAllowed(): Promise<boolean> {
  if (isTauri()) {
    try {
      const status = await checkPermissions();
      return status.location === "granted" || status.coarseLocation === "granted";
    } catch {
      // Desktop Tauri has no geolocation plugin: fall through to the browser check.
    }
  }
  try {
    const status = await navigator.permissions?.query({ name: "geolocation" });
    return status?.state === "granted";
  } catch {
    return false;
  }
}

/**
 * Quietly keeps the last known location fresh while the app is open, so an
 * SOS has something to send even when GPS fails at that moment. Only if
 * location is already allowed, low accuracy (easy on the battery).
 */
export async function refreshLastLocation(): Promise<void> {
  if (await locationAllowed()) await fix(false, 10_000, 5 * 60_000);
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
