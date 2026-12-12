import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  CostinestiBackground,
  CostinestiNightLightsOverlay,
} from "./CostinestiBackground";
import { ShellyRig } from "./ShellyRig";
import { festivalDate } from "../clock";
import { useClockOffset } from "../god/useClock";
import { timeOfDayNow } from "./timeOfDay";
import type {
  BackgroundDecorations,
  ShellSkinId,
  ShellyActionAnimation,
  ShellyBaseState,
} from "./types";
import "./ShellyStage.css";

const DECORATIONS: BackgroundDecorations = {
  ship: true,
  festivalGate: true,
  townSign: false,
};

interface ShellyStageProps {
  state?: ShellyBaseState;
  action?: ShellyActionAnimation | null;
  skin?: ShellSkinId;
  /** Rig size in px; the scene is sized to fit around it. */
  size?: number;
  /** Fill the parent edge to edge and scale Shelly to whatever space there is. */
  fill?: boolean;
  /** Floats over the scene (the login screen's language switcher, and the like). */
  children?: ReactNode;
  className?: string;
}

/** Shelly standing in the Costinești scene, lit for the current time of day. */
export function ShellyStage({
  state = "idle",
  action = null,
  skin = "scallop",
  size = 220,
  fill = false,
  children,
  className = "",
}: ShellyStageProps) {
  useClockOffset(); // repaint when the festival clock moves
  const timeOfDay = timeOfDayNow(festivalDate());
  const sceneRef = useRef<HTMLDivElement>(null);
  const [fitted, setFitted] = useState(size);

  useEffect(() => {
    const el = sceneRef.current;
    if (!fill || !el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      setFitted(Math.round(Math.max(140, Math.min(width * 0.7, height * 0.62, 420))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [fill]);

  const rigSize = fill ? fitted : size;
  const align = fill ? "xMinYMid" : "xMidYMid";

  return (
    <div
      ref={sceneRef}
      className={`shelly-scene${fill ? " shelly-scene-fill" : ""} ${className}`.trim()}
      style={fill ? undefined : { minHeight: Math.round(size * 0.86) }}
    >
      <CostinestiBackground
        timeOfDay={timeOfDay}
        decorations={DECORATIONS}
        align={align}
      />
      <div className="shelly-scene-rig">
        <ShellyRig skin={skin} state={state} action={action} timeOfDay={timeOfDay} size={rigSize} />
      </div>
      <div
        className={`costinesti-tint-overlay costinesti-tint-${timeOfDay}`}
        aria-hidden="true"
      />
      <CostinestiNightLightsOverlay
        timeOfDay={timeOfDay}
        decorations={DECORATIONS}
        align={align}
      />
      {children && <div className="shelly-scene-over">{children}</div>}
    </div>
  );
}
