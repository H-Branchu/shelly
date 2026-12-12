import { useCallback, useEffect, useRef, useState } from "react";
import {
  getCurrentLocation,
  watchLiveLocation,
  type LocationOptions,
  type LocationSnapshot,
} from "./location";

export type LocationStatus = "idle" | "requesting" | "watching" | "error";

export function useLiveLocation(options?: LocationOptions) {
  const [location, setLocation] = useState<LocationSnapshot | null>(null);
  const [status, setStatus] = useState<LocationStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const stopRef = useRef<(() => Promise<void>) | null>(null);
  const startingRef = useRef(false);
  const mountedRef = useRef(true);

  const enableHighAccuracy = options?.enableHighAccuracy;
  const timeout = options?.timeout;
  const maximumAge = options?.maximumAge;

  const stopWatching = useCallback(async () => {
    const stop = stopRef.current;
    stopRef.current = null;
    if (stop) {
      await stop().catch(() => {});
    }
    setStatus((prev) => (prev === "error" ? "error" : "idle"));
  }, []);

  const startWatching = useCallback(async () => {
    if (stopRef.current || startingRef.current) return;
    startingRef.current = true;
    setStatus("requesting");
    setError(null);

    let stop: (() => Promise<void>) | null = null;
    let failed = false;

    // Tears down the watcher created below, if any, and unblocks a restart.
    // Called from the error callback so a failed watch never leaves the UI in a
    // state where "Start" looks enabled but returns early.
    const halt = async () => {
      const current = stop;
      stop = null;
      stopRef.current = null;
      if (current) {
        await current().catch(() => {});
      }
    };

    try {
      stop = await watchLiveLocation(
        (next) => {
          if (!mountedRef.current || failed) return;
          setLocation(next);
          setStatus("watching");
          setError(null);
        },
        (err) => {
          if (!mountedRef.current) return;
          setError(err.message);
          setStatus("error");
          failed = true;
          void halt();
        },
        { enableHighAccuracy, timeout, maximumAge },
      );
      if (!mountedRef.current || failed) {
        await halt();
        return;
      }
      stopRef.current = stop;
      setStatus("watching");
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : String(err));
      setStatus("error");
    } finally {
      startingRef.current = false;
    }
  }, [enableHighAccuracy, timeout, maximumAge]);

  const refreshOnce = useCallback(async () => {
    setError(null);
    if (!stopRef.current) {
      setStatus("requesting");
    }
    try {
      const next = await getCurrentLocation({ enableHighAccuracy, timeout, maximumAge });
      if (!mountedRef.current) return;
      setLocation(next);
      setStatus(stopRef.current ? "watching" : "idle");
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : String(err));
      // A failed one-off refresh must not hide an active watcher: keep it
      // stoppable by keeping the watching state.
      setStatus(stopRef.current ? "watching" : "error");
    }
  }, [enableHighAccuracy, timeout, maximumAge]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const stop = stopRef.current;
      stopRef.current = null;
      if (stop) {
        void stop().catch(() => {});
      }
    };
  }, []);

  return {
    location,
    status,
    error,
    isWatching: status === "watching",
    startWatching,
    stopWatching,
    refreshOnce,
  };
}
