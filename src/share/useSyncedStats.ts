import { useEffect, useState } from "react";
import { api, STORAGE_PREFIX, type UserStats } from "../api";

/** Last synced stats, so Wrapped still has numbers with no signal. */
export const WRAPPED_STATS_CACHE_KEY = `${STORAGE_PREFIX}wrappedStats`;

function readCache(): UserStats | null {
  try {
    const raw = localStorage.getItem(WRAPPED_STATS_CACHE_KEY);
    return raw ? (JSON.parse(raw) as UserStats) : null;
  } catch {
    return null;
  }
}

/**
 * The user's synced stats: cached value first (offline-first), refreshed from
 * the server while `enabled`. Network errors keep the cache; a real 401 is
 * handled globally by the api layer.
 */
export function useSyncedStats(enabled: boolean): UserStats | null {
  const [stats, setStats] = useState<UserStats | null>(readCache);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    api
      .myStats()
      .then((fresh) => {
        if (cancelled) return;
        setStats(fresh);
        try {
          localStorage.setItem(WRAPPED_STATS_CACHE_KEY, JSON.stringify(fresh));
        } catch {
          // storage full/blocked: the in-memory copy is enough for this session
        }
      })
      .catch(() => {
        // Offline or server error: keep showing the cached numbers.
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return stats;
}
