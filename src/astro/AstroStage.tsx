import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ShellyActionAnimation, ShellyBaseState } from "../shelly/types";
import type { AstroScene } from "./scene";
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

/** The astronaut on the Beach Please main stage, in 3D. Fills its parent. */
export function AstroStage({ state = "idle", action = null, children }: Props) {
  // Test branch: add ?look=low_health (or dry, sunburnt, ...) to preview a mood.
  const look = new URLSearchParams(window.location.search).get("look");
  const shown = look && LOOKS.includes(look as ShellyBaseState) ? (look as ShellyBaseState) : state;

  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<AstroScene | null>(null);
  const latest = useRef({ shown, action });
  latest.current = { shown, action };
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // The 3D library is loaded only when Home is shown.
    void import("./scene").then(({ createAstroScene }) => {
      if (cancelled || !host.current) return;
      try {
        scene.current = createAstroScene(host.current);
        scene.current.set(latest.current.shown, latest.current.action);
      } catch {
        setFailed(true); // no WebGL
      }
    });
    return () => {
      cancelled = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    scene.current?.set(shown, action);
  }, [shown, action]);

  return (
    <div ref={host} className="shelly-scene shelly-scene-fill astro-scene">
      {failed && <img className="astro-fallback" src="/bplogo-text.svg" alt="Beach, Please!" />}
      {children && <div className="shelly-scene-over">{children}</div>}
    </div>
  );
}
