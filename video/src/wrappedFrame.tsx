import { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { flushSync } from "react-dom";
import "../../src/theme.css";
import { WrappedPage } from "../../src/share/WrappedPage";
import type { WrappedStats } from "../../src/share/types";

declare global {
  interface Window {
    __slide?: (i: number) => void;
    __rate?: number;
    __ready?: boolean;
  }
}

/** One crew member's festival, for the film. */
const STATS: WrappedStats = {
  displayName: "Ana",
  personal: { steps: 61540, waterMl: 9400, sleepHours: 5.5 },
  mascot: { lowestHealth: 41, sunburns: 2, daysAlive: 5 },
};

// The film plays the app's Wrapped a little faster than a person would tap through it.
window.__rate = 1.35;

/** The app's real Wrapped page. The film starts it and moves it on with __slide(n). */
function Frame() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let cur = -1;
    window.__slide = (i) => {
      if (i < 0) return;
      if (cur < 0) {
        cur = 0;
        flushSync(() => setOn(true));
      }
      while (cur < i) {
        cur += 1;
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
      }
    };
    window.__ready = true;
  }, []);
  return on ? <WrappedPage stats={STATS} onClose={() => {}} /> : null;
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(<Frame />);
