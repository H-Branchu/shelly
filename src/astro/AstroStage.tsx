import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { SHELLY_ACTIONS, type ShellyActionAnimation, type ShellyBaseState } from "../shelly/types";
import { AstroRig } from "./AstroRig";
import type { StageFit } from "./scene";
import "../shelly/ShellyStage.css";
import "./astro.css";

type Props = {
  state?: ShellyBaseState;
  action?: ShellyActionAnimation | null;
  children?: ReactNode;
};

const LOOKS: ShellyBaseState[] = [
  "idle", "hyper", "sunburnt", "dry", "sleepy", "sad", "fat", "drunk", "low_health",
];

/** Test branch: ?act=drink_water (and the rest) replays one action over and over. */
function useDemoAction(): ShellyActionAnimation | null {
  const [playing, setPlaying] = useState<ShellyActionAnimation | null>(null);
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("act");
    const meta = SHELLY_ACTIONS.find((a) => a.id === asked);
    if (!meta) return;
    let timer = 0;
    const run = (on: boolean) => {
      setPlaying(on ? meta.id : null);
      timer = window.setTimeout(() => run(!on), on ? meta.durationMs : 900);
    };
    run(true);
    return () => window.clearTimeout(timer);
  }, []);
  return playing;
}

/** The astronaut on the Beach Please main stage. Fills its parent. */
export function AstroStage({ state = "idle", action = null, children }: Props) {
  // Test branch: add ?look=low_health (or dry, sunburnt, ...) to preview a mood.
  const look = new URLSearchParams(window.location.search).get("look");
  const shown = look && LOOKS.includes(look as ShellyBaseState) ? (look as ShellyBaseState) : state;
  const demo = useDemoAction();

  const host = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<StageFit | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let dispose = () => {};
    // The 3D library (for the lights) is loaded only when Home is shown.
    void import("./scene").then(({ createAstroScene }) => {
      if (cancelled || !host.current) return;
      try {
        dispose = createAstroScene(host.current, setFit);
      } catch {
        setFailed(true); // no WebGL
      }
    });
    return () => {
      cancelled = true;
      dispose();
    };
  }, []);

  // The drawing is 340 tall with the floor at 320; on the stage he is 2.95 units tall.
  const scale = fit ? (2.95 * fit.unit) / 286 : 0;
  const place: CSSProperties = fit
    ? {
        width: 320 * scale,
        height: 340 * scale,
        bottom: fit.floor - 20 * scale,
        WebkitBoxReflect: `below ${-40 * scale}px linear-gradient(transparent 72%, rgba(0, 0, 0, 0.28))`,
      }
    : { height: "80%", bottom: 0 };

  return (
    <div ref={host} className="shelly-scene shelly-scene-fill astro-scene">
      {failed && <img className="astro-fallback" src="/bplogo-text.svg" alt="" />}
      {(fit || failed) && <AstroRig state={shown} action={demo ?? action} style={place} />}
      {children && <div className="shelly-scene-over">{children}</div>}
    </div>
  );
}
