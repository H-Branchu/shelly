import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ShellyActionAnimation, ShellyBaseState } from "../shelly/types";
import { AstroRig } from "./AstroRig";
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

/** Two big lamps, mirrored: they swing and dim together, never against each other. */
const LAMPS = [
  { x: 300, aim: -17, mirror: 1 },
  { x: 700, aim: 17, mirror: -1 },
];

function Stage() {
  return (
    <svg className="astro-stage" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id="st-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#39ff14" stopOpacity="0.7" />
          <stop offset="0.6" stopColor="#39ff14" stopOpacity="0.22" />
          <stop offset="1" stopColor="#39ff14" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="st-glow">
          <stop offset="0" stopColor="#39ff14" stopOpacity="0.4" />
          <stop offset="1" stopColor="#39ff14" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="1000" height="600" fill="#010201" />

      <g className="st-lights">
        {LAMPS.map((l) => (
          <g
            key={l.x}
            className="st-lamp"
            style={{ transformOrigin: `${l.x}px 40px`, "--from": `${l.aim - 9 * l.mirror}deg`, "--to": `${l.aim + 9 * l.mirror}deg` } as React.CSSProperties}
          >
            {/* two layers, the wider one fainter, for a soft edge */}
            <path d={`M${l.x - 16} 40L${l.x - 170} 600h340L${l.x + 16} 40z`} fill="url(#st-beam)" opacity="0.45" />
            <path d={`M${l.x - 10} 40L${l.x - 100} 600h200L${l.x + 10} 40z`} fill="url(#st-beam)" opacity="0.75" />
          </g>
        ))}
      </g>

      <image href="/bplogo-text.svg" x="360" y="120" width="280" height="130" preserveAspectRatio="xMidYMid meet" />

      {/* floor */}
      <rect y="486" width="1000" height="114" fill="#000" />
      <path d="M0 486H1000" stroke="#39ff14" strokeWidth="2" opacity="0.55" />
      <ellipse cx="500" cy="548" rx="230" ry="46" fill="url(#st-glow)" />
    </svg>
  );
}

/** The astronaut on the Beach Please main stage. Fills its parent. */
export function AstroStage({ state = "idle", action = null, children }: Props) {
  // Test branch: add ?look=low_health (or dry, sunburnt, ...) to preview a mood.
  const look = new URLSearchParams(window.location.search).get("look");
  const shown = look && LOOKS.includes(look as ShellyBaseState) ? (look as ShellyBaseState) : state;
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(220);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      setSize(Math.round(Math.max(120, Math.min(width * 0.52, height * 0.42, 280))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="shelly-scene shelly-scene-fill astro-scene">
      <Stage />
      <div className="shelly-scene-rig">
        <AstroRig state={shown} action={action} size={size} />
      </div>
      {children && <div className="shelly-scene-over">{children}</div>}
    </div>
  );
}
