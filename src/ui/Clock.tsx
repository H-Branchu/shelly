import { useEffect, useState } from "react";
import { useLang } from "../auth/i18n";
import { formatClock, msUntilNextMinute } from "./formatClock";

/** The time on the home scene. Replaces the Android status bar clock, which the app hides. */
export function Clock() {
  const { lang } = useLang();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const d = new Date();
      setNow(d);
      timer = setTimeout(tick, msUntilNextMinute(d));
    };
    timer = setTimeout(tick, msUntilNextMinute(new Date()));
    // Timers are throttled while the app is in the background: catch up on return.
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      clearTimeout(timer);
      tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return <span className="chip chip-clock">🕒 {formatClock(now, lang)}</span>;
}
