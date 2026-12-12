import { invoke } from "@tauri-apps/api/core";

export type AccessStatus = "granted" | "denied" | "unsupported" | "unavailable";
export type IntervalState = "interactive" | "non_interactive" | "unknown";
export interface ActivityInterval {
  startMs: number;
  endMs: number;
  state: IntervalState;
}
export type ActivityResult =
  | { status: "available" | "partial"; intervals: ActivityInterval[]; interactiveMs: number; nonInteractiveMs: number; unknownMs: number }
  | { status: "permission_denied" | "history_unavailable" | "unsupported" | "unavailable" };

/** Check again after returning from Settings: opening it does not grant access. */
export function checkPhoneActivityAccess(): Promise<{ status: AccessStatus }> {
  return invoke("plugin:phone-activity|check_access");
}

export function openPhoneActivityAccessSettings(): Promise<{ status: "opened" | "unsupported" | "unavailable" }> {
  return invoke("plugin:phone-activity|open_access_settings");
}

/** Query a past, non-empty window (Unix epoch milliseconds), at most seven days. */
export function queryPhoneActivity(startMs: number, endMs: number): Promise<ActivityResult> {
  if (!Number.isSafeInteger(startMs) || !Number.isSafeInteger(endMs) || startMs < 0 || endMs <= startMs || endMs > Date.now() || endMs - startMs > 7 * 24 * 60 * 60 * 1000) {
    return Promise.reject(new Error("Window must be in the past, non-empty, and at most seven days"));
  }
  return invoke("plugin:phone-activity|query_activity", { window: { startMs, endMs } });
}
