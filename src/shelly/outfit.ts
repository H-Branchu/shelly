import { useSyncExternalStore } from "react";
import { STORAGE_PREFIX } from "../api";
import { GLASSES_OPTIONS, HAT_OPTIONS, type WardrobeSelection } from "./types";

/**
 * What Shelly wears. Chosen in the wardrobe, kept on this phone (logout wipes it
 * with everything else under `shelly.`), and worn on Home and on shared stories.
 */
const keyFor = (userId: number) => `${STORAGE_PREFIX}outfit.${userId}`;

export const NO_OUTFIT: WardrobeSelection = { hat: "none", glasses: "none" };

/** Whatever is stored, cleaned up: an unknown or removed item becomes "none". */
export function parseOutfit(raw: string | null): WardrobeSelection {
  try {
    const data = JSON.parse(raw ?? "null") as Partial<WardrobeSelection> | null;
    return {
      hat: HAT_OPTIONS.find((o) => o.id === data?.hat)?.id ?? "none",
      glasses: GLASSES_OPTIONS.find((o) => o.id === data?.glasses)?.id ?? "none",
    };
  } catch {
    return NO_OUTFIT;
  }
}

let outfit: WardrobeSelection = NO_OUTFIT;
let owner: number | null = null;
const listeners = new Set<() => void>();

/** Switch to this account's outfit (none for nobody), so the next person on a phone starts bare. */
export function selectOutfitUser(userId: number | null): void {
  if (owner === userId) return;
  owner = userId;
  outfit = userId === null ? NO_OUTFIT : parseOutfit(localStorage.getItem(keyFor(userId)));
  listeners.forEach((l) => l());
}

export function getOutfit(): WardrobeSelection {
  return outfit;
}

export function setOutfit(next: WardrobeSelection): void {
  if (next.hat === outfit.hat && next.glasses === outfit.glasses) return;
  outfit = next;
  try {
    if (owner === null) return;
    if (next.hat === "none" && next.glasses === "none") localStorage.removeItem(keyFor(owner));
    else localStorage.setItem(keyFor(owner), JSON.stringify(next));
  } catch {
    // Storage full/blocked: the outfit still shows until the app closes.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useOutfit(): WardrobeSelection {
  return useSyncExternalStore(subscribe, getOutfit);
}
