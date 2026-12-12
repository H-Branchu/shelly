import { useSyncExternalStore } from "react";
import { clockOffset, subscribeClock } from "../clock";

/** Re-renders the component whenever the festival clock is moved. Returns the offset. */
export function useClockOffset(): number {
  return useSyncExternalStore(subscribeClock, clockOffset);
}
