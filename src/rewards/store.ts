import { useEffect, useSyncExternalStore } from "react";
import { rewardsApi, type RewardsState } from "../api";

/** How often the rewards are fetched again while something shows them. */
const POLL_MS = 60_000;

// One copy shared by everything that shows rewards (the Home chip and the crew
// card), so they agree and the server is asked once, not once per component.
let state: RewardsState | null = null;
let failed = false;
const listeners = new Set<() => void>();
let inflight: Promise<void> | null = null;

function emit() {
  for (const l of listeners) l();
}

export function setRewards(next: RewardsState) {
  state = next;
  failed = false;
  emit();
}

export function refreshRewards(): Promise<void> {
  inflight ??= rewardsApi
    .get()
    .then(setRewards, () => {
      failed = true;
      emit();
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Forget the last account's rewards (log out, leaving a crew). */
export function clearRewards() {
  state = null;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The crew's rewards, refreshed every minute while on screen. Null until loaded. */
export function useRewards(enabled = true): { rewards: RewardsState | null; failed: boolean } {
  const rewards = useSyncExternalStore(subscribe, () => state);
  const hasFailed = useSyncExternalStore(subscribe, () => failed);
  useEffect(() => {
    if (!enabled) return;
    void refreshRewards();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refreshRewards();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [enabled]);
  return { rewards: enabled ? rewards : null, failed: hasFailed };
}

/** Today's goal, or null outside the festival. */
export function todaysGoal(rewards: RewardsState | null) {
  if (!rewards) return null;
  return rewards.days.find((d) => d.day === rewards.current_day) ?? null;
}
