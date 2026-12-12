import { useEffect } from "react";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";
import { resetClock, setClockOffset } from "../clock";
import { setDrinks } from "./drinks";
import { setPins } from "./pins";
import { playPurchases } from "./purchases";

const POLL_MS = 5_000;

/**
 * Quietly keeps this phone in step with the demo control panel: the festival
 * clock, pinned values and purchases to play. It shows nothing and swallows
 * every failure (no signal is normal at a festival); the next tick retries.
 */
export function GodSync() {
  const { user, online } = useAuth();

  useEffect(() => {
    if (!user) {
      // Logged out: the next person on this phone starts on real time, unpinned.
      resetClock();
      setPins({});
      setDrinks(null);
      return;
    }
    if (!online) return;

    let stopped = false;
    const tick = async () => {
      try {
        const sync = await api.godSync();
        if (stopped) return;
        setClockOffset(sync.clock_offset_ms);
        setPins(sync.pins);
        setDrinks({ energyAtMs: sync.energy_at_ms ?? null, alcoholAtMs: sync.alcohol_at_ms ?? [] });
        const played = playPurchases(sync.purchases);
        if (played.length > 0) await api.godAck(played);
      } catch {
        // Offline or a blip: keep what we have.
      }
    };
    void tick();
    const id = window.setInterval(() => void tick(), POLL_MS);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  }, [user, online]);

  return null;
}
