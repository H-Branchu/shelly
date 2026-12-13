import { useEffect } from "react";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";
import { resetClock, setClockOffset } from "../clock";
import { setDrinks } from "./drinks";
import { setPins } from "./pins";
import { playPurchases } from "./purchases";

// Short, because a preset pressed in god mode should show on the phones right away.
const POLL_MS = 1_000;

/** Fired when the panel changed something for this phone, so other pollers can refresh now. */
export const GOD_CHANGED_EVENT = "shelly:god-changed";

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
    let lastKey = "";
    const tick = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const sync = await api.godSync();
        if (stopped) return;
        const key = JSON.stringify([sync.clock_offset_ms, sync.pins, sync.energy_at_ms, sync.alcohol_at_ms, sync.purchases]);
        if (key !== lastKey) {
          if (lastKey !== "") window.dispatchEvent(new Event(GOD_CHANGED_EVENT));
          lastKey = key;
        }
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
