import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { ShellyActionAnimation, ShellyBaseState, WardrobeSelection } from "../shelly/types";
import { AstroRig } from "./AstroRig";
import type { StageFit } from "./scene";
import "./astro.css";

type Props = {
  state?: ShellyBaseState;
  action?: ShellyActionAnimation | null;
  wardrobe?: WardrobeSelection;
  /** Fill the parent edge to edge (Home). Without it the stage is a card with its own shape. */
  fill?: boolean;
  /** Floats over the scene (the login screen's language switcher, and the like). */
  children?: ReactNode;
  className?: string;
};

/** The astronaut on the Beach Please main stage. */
export function AstroStage({ state = "idle", action = null, wardrobe, fill = false, children, className = "" }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<StageFit | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let dispose = () => {};
    // The 3D library (for the lights) is loaded only when the stage is shown.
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
    <div ref={host} className={`astro-scene${fill ? " astro-scene-fill" : ""} ${className}`.trim()}>
      {failed && <img className="astro-fallback" src="/bplogo-text.svg" alt="" />}
      {(fit || failed) && <AstroRig state={state} action={action} wardrobe={wardrobe} style={place} />}
      {children && <div className="astro-scene-over">{children}</div>}
    </div>
  );
}
