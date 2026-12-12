import { useEffect, useRef } from "react";
import { rewardsApi } from "../api";
import { refreshRewards } from "./store";

/** The server keeps one reading per person per 5 minutes; a regular report this often. */
export const REPORT_EVERY_MS = 4 * 60_000;
/** A real change in health is reported sooner, but not on every tick. */
export const MIN_GAP_MS = 30_000;

let forceNext = false;
const senders = new Set<() => void>();

/** Send a reading now even if one just went (the demo moved to another day). */
export function reportHealthNow() {
  forceNext = true;
  for (const send of senders) send();
}

export type LastReport = { at: number; percent: number } | null;

/** Whether to send Shelly's health now, given the last report that got through. */
export function shouldReport(last: LastReport, percent: number, now: number): boolean {
  if (last === null) return true;
  const since = now - last.at;
  if (since >= REPORT_EVERY_MS) return true;
  return since >= MIN_GAP_MS && percent !== last.percent;
}

/**
 * While the app is open, tell the server how Shelly is doing, so the crew's
 * daily goal can be judged. Health is worked out on the phone, but in a crew
 * every phone draws the same shared Shelly (#38, crew/crewAvatar.ts), so the
 * crew's phones report the same number.
 *
 * No signal: the reading is skipped, the next one tries again. A few missing
 * minutes don't change a day's average.
 */
export function useReportHealth(percent: number | null) {
  const last = useRef<LastReport>(null);
  const latest = useRef(percent);
  latest.current = percent;

  const send = useRef(() => {
    const p = latest.current;
    const at = Date.now();
    const forced = forceNext;
    if (p === null || !shouldReport(forced ? null : last.current, p, at)) return;
    forceNext = false;
    rewardsApi.reportHealth(p).then(
      () => {
        last.current = { at, percent: p };
        if (forced) void refreshRewards();
      },
      () => {},
    );
  }).current;

  const active = percent !== null;
  useEffect(() => {
    if (!active) return;
    senders.add(send);
    const timer = setInterval(send, MIN_GAP_MS);
    return () => {
      senders.delete(send);
      clearInterval(timer);
    };
  }, [active, send]);

  // Right away on open, and soon after Shelly's health changes.
  useEffect(send, [percent, send]);
}
