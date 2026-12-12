import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  locationApi,
  STORAGE_PREFIX,
  type CrewMeetupPin,
  type CrewMemberLocation,
} from "../api";
import { useAuth } from "../auth/AuthContext";
import type { LocationSnapshot } from "../location";
import { useLiveLocation } from "../useLiveLocation";

/**
 * Crew location sharing lives here, not inside the map screen, because sharing
 * must keep working while the user is on Home or looking at the crew tab. It
 * used to sit in `FestivalMap`, so friends only saw you while you had the map
 * open.
 *
 * Privacy rules:
 * - Sharing starts only when the user taps "Share my location" (no silent
 *   tracking), and stopping deletes the server row and the local fix.
 * - Friend positions are cached under `shelly.` so the map still draws the last
 *   known dots offline; logout wipes that prefix.
 * - The backend refuses rows older than an hour; the UI additionally marks
 *   anything older than STALE_AFTER_MS as "last seen", never as live.
 */

const CACHE_KEY = `${STORAGE_PREFIX}crewLocations`;
const MEETUP_CACHE_KEY = `${STORAGE_PREFIX}crewMeetup`;
const UPLOAD_EVERY_MS = 10_000;
const POLL_EVERY_MS = 15_000;
// Re-exported so the map can import everything about sharing from one module.
export { isStale, STALE_AFTER_MS } from "./locationFreshness";

export type SharingStatus = "off" | "locating" | "sharing" | "error";

type CrewLocationValue = {
  friends: CrewMemberLocation[];
  meetup: CrewMeetupPin | null;
  /** My current fix (null until GPS has an answer). */
  location: LocationSnapshot | null;
  status: SharingStatus;
  error: string | null;
  sharing: boolean;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  refresh: () => Promise<void>;
  saveMeetup: (pin: { label: string; note?: string; lat: number; lon: number }) => Promise<void>;
  clearMeetup: () => Promise<void>;
};

const CrewLocationContext = createContext<CrewLocationValue | null>(null);

function readCachedFriends(): CrewMemberLocation[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CrewMemberLocation[]) : [];
  } catch {
    return [];
  }
}

function readCachedMeetup(): CrewMeetupPin | null {
  try {
    const raw = localStorage.getItem(MEETUP_CACHE_KEY);
    return raw ? (JSON.parse(raw) as CrewMeetupPin) : null;
  } catch {
    return null;
  }
}

export function CrewLocationProvider({ children }: { children: ReactNode }) {
  const { user, online } = useAuth();
  const {
    location,
    status: watchStatus,
    error: watchError,
    startWatching,
    stopWatching,
  } = useLiveLocation();

  const [sharing, setSharing] = useState(false);
  const [friends, setFriends] = useState<CrewMemberLocation[]>(readCachedFriends);
  const [meetup, setMeetup] = useState<CrewMeetupPin | null>(readCachedMeetup);
  const [error, setError] = useState<string | null>(null);
  const lastUploadedRef = useRef(0);

  // Poll the crew while logged in, whether or not I share: seeing friends must
  // not require handing out my own position.
  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const [list, meetupResult] = await Promise.allSettled([
        locationApi.crewLocations(),
        locationApi.getMeetup(),
      ]);
      if (list.status === "fulfilled") {
        setFriends(list.value);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(list.value));
        } catch {
          // Storage full/blocked: the map still works from memory.
        }
      }
      if (meetupResult.status === "fulfilled") {
        setMeetup(meetupResult.value);
        try {
          if (meetupResult.value) {
            localStorage.setItem(MEETUP_CACHE_KEY, JSON.stringify(meetupResult.value));
          } else {
            localStorage.removeItem(MEETUP_CACHE_KEY);
          }
        } catch {
          // ignore
        }
      }
    } catch {
      // Offline-first: keep showing the cached list.
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      // Logged out: drop other people's positions from memory and disk.
      setFriends([]);
      setMeetup(null);
      setSharing(false);
      setError(null);
      void stopWatching();
      try {
        localStorage.removeItem(CACHE_KEY);
        localStorage.removeItem(MEETUP_CACHE_KEY);
      } catch {
        // ignore
      }
      return;
    }
    void refresh();
    if (!online) return;
    const timer = window.setInterval(() => void refresh(), POLL_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [user, online, refresh, stopWatching]);

  // Upload my fix while sharing, throttled: a 1 Hz GPS is not a 1 Hz database.
  useEffect(() => {
    if (!sharing || !online || !location) return;
    const now = Date.now();
    if (now - lastUploadedRef.current < UPLOAD_EVERY_MS) return;
    lastUploadedRef.current = now;
    void locationApi
      .update(location.latitude, location.longitude, location.accuracy)
      .then(() => setError(null))
      .catch(() => {
        // Transient: the next fix retries.
      });
  }, [sharing, online, location]);

  // If the watcher dies (permission denied, GPS off), sharing is over: flips the
  // switch back and explains, instead of leaving a button that looks live.
  useEffect(() => {
    if (watchStatus !== "error" || !sharing) return;
    setSharing(false);
    setError(watchError);
  }, [watchStatus, watchError, sharing]);

  const start = useCallback(async () => {
    setSharing(true);
    setError(null);
    await startWatching();
  }, [startWatching]);

  const stop = useCallback(async () => {
    setSharing(false);
    lastUploadedRef.current = 0;
    await stopWatching();
    // Erase the stored position: "stop" must mean stop, not "freeze my dot".
    if (user && online) {
      try {
        await locationApi.clear();
      } catch {
        // If this fails the server TTL still removes the dot within an hour.
      }
    }
  }, [online, stopWatching, user]);

  const saveMeetup = useCallback(
    async (pin: { label: string; note?: string; lat: number; lon: number }) => {
      const optimistic: CrewMeetupPin = {
        label: pin.label,
        note: pin.note ?? "",
        lat: pin.lat,
        lon: pin.lon,
        set_by_name: user?.display_name ?? user?.username ?? "You",
        updated_at: new Date().toISOString(),
      };
      setMeetup(optimistic);
      try {
        localStorage.setItem(MEETUP_CACHE_KEY, JSON.stringify(optimistic));
      } catch {
        // ignore
      }
      if (user && online) {
        try {
          const saved = await locationApi.setMeetup(pin);
          setMeetup(saved);
          localStorage.setItem(MEETUP_CACHE_KEY, JSON.stringify(saved));
        } catch {
          // Offline-first: keep optimistic local pin until reconnect.
        }
      }
    },
    [online, user],
  );

  const clearMeetup = useCallback(async () => {
    setMeetup(null);
    try {
      localStorage.removeItem(MEETUP_CACHE_KEY);
    } catch {
      // ignore
    }
    if (user && online) {
      try {
        await locationApi.clearMeetup();
      } catch {
        // ignore
      }
    }
  }, [online, user]);

  const value = useMemo<CrewLocationValue>(
    () => ({
      friends,
      meetup,
      location,
      status: !sharing ? "off" : watchStatus === "error" ? "error" : location ? "sharing" : "locating",
      error,
      sharing,
      start,
      stop,
      refresh,
      saveMeetup,
      clearMeetup,
    }),
    [friends, meetup, location, sharing, watchStatus, error, start, stop, refresh, saveMeetup, clearMeetup],
  );

  return <CrewLocationContext.Provider value={value}>{children}</CrewLocationContext.Provider>;
}

export function useCrewLocations(): CrewLocationValue {
  const ctx = useContext(CrewLocationContext);
  if (!ctx) throw new Error("useCrewLocations must be used inside <CrewLocationProvider>");
  return ctx;
}
