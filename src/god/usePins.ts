import { useSyncExternalStore } from "react";
import type { GodPins } from "../api";
import { getDrinks, subscribeDrinks, type GodDrinks } from "./drinks";
import { getPins, subscribePins } from "./pins";

export function usePins(): GodPins {
  return useSyncExternalStore(subscribePins, getPins);
}

export function useDrinks(): GodDrinks | null {
  return useSyncExternalStore(subscribeDrinks, getDrinks);
}
