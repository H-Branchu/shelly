import { useSyncExternalStore } from "react";
import { SHELLY_ACTIONS, SHELLY_STATES, type ShellyActionAnimation, type ShellyBaseState } from "../shelly/types";

/** A mood or action picked in Settings > Dev tools, shown on Home instead of the live one. */
export type AvatarPreview =
  | { kind: "state"; id: ShellyBaseState }
  | { kind: "action"; id: ShellyActionAnimation }
  | null;

/** Links still work too: ?look=sad or ?act=drink_water. */
function fromUrl(): AvatarPreview {
  if (typeof window === "undefined") return null;
  const query = new URLSearchParams(window.location.search);
  const look = SHELLY_STATES.find((s) => s.id === query.get("look"));
  if (look) return { kind: "state", id: look.id };
  const act = SHELLY_ACTIONS.find((a) => a.id === query.get("act"));
  return act ? { kind: "action", id: act.id } : null;
}

let current: AvatarPreview = fromUrl();
const listeners = new Set<() => void>();

export function setAvatarPreview(next: AvatarPreview) {
  current = next;
  listeners.forEach((listener) => listener());
}

export function useAvatarPreview(): AvatarPreview {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}

export function previewName(preview: AvatarPreview): string {
  if (!preview) return "";
  const list: { id: string; name: string }[] = preview.kind === "state" ? SHELLY_STATES : SHELLY_ACTIONS;
  return list.find((item) => item.id === preview.id)?.name ?? preview.id;
}
