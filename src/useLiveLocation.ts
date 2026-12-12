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
      await stop();
    }
    setStatus((prev) => (prev === "error" ? "error" : "idle"));
  }, []);

  const startWatching = useCallback(async () => {
    if (stopRef.current || startingRef.current) return;
    startingRef.current = true;
    setStatus("requesting");
    setError(null);

    try {
      const stop = await watchLiveLocation(
        (next) => {
          if (!mountedRef.current) return;
          setLocation(next);
          setStatus("watching");
          setError(null);
        },
        (err) => {
          if (!mountedRef.current) return;
          setError(err.message);
          setStatus("error");
        },
        { enableHighAccuracy, timeout, maximumAge },
      );
      if (!mountedRef.current) {
        await stop();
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
      setStatus("error");
    }
  }, [enableHighAccuracy, timeout, maximumAge]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const stop = stopRef.current;
      stopRef.current = null;
      if (stop) {
        void stop();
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
