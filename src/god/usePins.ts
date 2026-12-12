import { useSyncExternalStore } from "react";
import type { GodPins } from "../api";
import { getPins, subscribePins } from "./pins";

export function usePins(): GodPins {
  return useSyncExternalStore(subscribePins, getPins);
}
