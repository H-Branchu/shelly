import { useCallback, useEffect, useRef, useState } from "react";
import { GOD_CHANGED_EVENT } from "../god/GodSync";
import { ApiError, crewAvatarApi, type AvatarVitalsReport, type CrewAvatar } from "../api";
import {
  readCachedCrewAvatar,
  shouldReportVitals,
  VITALS_MIN_GAP_MS,
  writeCachedCrewAvatar,
  type LastVitalsReport,
} from "./crewAvatar";

// Near real time: when a crewmate drinks water or wanders off, every screen
// shows the new Shelly within a few seconds.
const POLL_EVERY_MS = 1_500;

export type CrewAvatarLink = {
  shared: CrewAvatar | null;
  /** When the server last answered (ms), null if only the cache is known. */
  fetchedAt: number | null;
};

/**
 * Keeps this phone in step with the crew's shared Shelly while the user is in
 * a crew: reports the phone's own vitals (throttled, sooner after a change) and
 * polls the crew average plus the apart timer.
 *
 * No signal: the cached answer keeps drawing the crew's Shelly; reports are
 * skipped and the next one tries again. Not in a crew: returns null, so the
 * phone's own Shelly is used.
 */
export function useCrewAvatar(
  inCrew: boolean,
  online: boolean,
  report: AvatarVitalsReport,
): CrewAvatarLink {
  const [shared, setShared] = useState<CrewAvatar | null>(() =>
    inCrew ? readCachedCrewAvatar() : null,
  );
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const last = useRef<LastVitalsReport>(null);
  const latest = useRef(report);
  latest.current = report;
  // A fetch that was in flight when the crew was left must not write the old
  // crew's Shelly back into the cache: the next crew would draw it briefly.
  const member = useRef(inCrew);
  member.current = inCrew;

  const refresh = useCallback(async () => {
    try {
      const next = await crewAvatarApi.get();
      if (!member.current) return;
      setShared(next);
      setFetchedAt(Date.now());
      writeCachedCrewAvatar(next);
    } catch (err) {
      // 404: we're not in a crew any more (left on another phone). Anything
      // else is festival wifi: keep the cached Shelly.
      if (err instanceof ApiError && err.status === 404 && member.current) {
        setShared(null);
        writeCachedCrewAvatar(null);
      }
    }
  }, []);

  const send = useCallback(async () => {
    const r = latest.current;
    const at = Date.now();
    if (!shouldReportVitals(last.current, r, at)) return;
    const key = JSON.stringify(r);
    try {
      await crewAvatarApi.reportVitals(r);
      last.current = { at, key };
      // My change should show on the shared Shelly now, not at the next poll.
      await refresh();
    } catch {
      // Offline: the next tick retries.
    }
  }, [refresh]);

  // Leaving the crew (or logging out) drops the shared Shelly and its cache.
  useEffect(() => {
    if (inCrew) return;
    setShared(null);
    setFetchedAt(null);
    writeCachedCrewAvatar(null);
    last.current = null;
  }, [inCrew]);

  useEffect(() => {
    if (!inCrew || !online) return;
    void refresh();
    const poll = window.setInterval(() => {
      if (document.visibilityState !== "hidden") void refresh();
    }, POLL_EVERY_MS);
    const tick = window.setInterval(() => void send(), VITALS_MIN_GAP_MS);
    // The control panel just changed something: the crew's Shelly is already updated on the server.
    const onGod = () => void refresh();
    window.addEventListener(GOD_CHANGED_EVENT, onGod);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
      window.removeEventListener(GOD_CHANGED_EVENT, onGod);
    };
  }, [inCrew, online, refresh, send]);

  // Soon after the phone's own vitals change (water, shade, a purchase).
  const reportKey = JSON.stringify(report);
  useEffect(() => {
    if (inCrew && online) void send();
  }, [reportKey, inCrew, online, send]);

  return inCrew ? { shared, fetchedAt } : { shared: null, fetchedAt: null };
}
