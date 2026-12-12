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

/** Moving-head lamps on the truss: x, sweep range in degrees, seconds per sweep. */
const LAMPS = [
  { x: 320, from: -38, to: 8, dur: 5.5 },
  { x: 390, from: -12, to: 30, dur: 4.2 },
  { x: 460, from: -28, to: 18, dur: 6.4 },
  { x: 540, from: 28, to: -18, dur: 5.1 },
  { x: 610, from: 12, to: -30, dur: 4.7 },
  { x: 680, from: 38, to: -8, dur: 6 },
];

/** Crowd heads along the front of the stage (fixed, so it never jumps). */
const CROWD = Array.from({ length: 46 }, (_, i) => ({
  x: 8 + i * 22,
  y: 582 + ((i * 37) % 17),
  r: 9 + ((i * 13) % 5),
  hand: i % 5 === 2,
}));

const LOOKS: ShellyBaseState[] = [
  "idle", "hyper", "sunburnt", "dry", "sleepy", "sad", "fat", "drunk", "low_health",
];

function Stage() {
  return (
    <svg className="astro-stage" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id="st-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#39ff14" stopOpacity="0.75" />
          <stop offset="1" stopColor="#39ff14" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="st-glow">
          <stop offset="0" stopColor="#39ff14" stopOpacity="0.45" />
          <stop offset="1" stopColor="#39ff14" stopOpacity="0" />
        </radialGradient>
        <pattern id="st-led" width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="4.5" cy="4.5" r="1.3" fill="#39ff14" opacity="0.22" />
        </pattern>
      </defs>

      <rect width="1000" height="600" fill="#020302" />
      <ellipse className="st-haze" cx="500" cy="330" rx="420" ry="250" fill="url(#st-glow)" opacity="0.5" />

      {/* LED wall */}
      <rect x="315" y="125" width="370" height="245" rx="6" fill="#050805" stroke="#173d10" strokeWidth="2" />
      <rect x="315" y="125" width="370" height="245" fill="url(#st-led)" />
      <image className="st-logo" href="/bplogo-text.svg" x="350" y="140" width="300" height="130" preserveAspectRatio="xMidYMid meet" />
      <g className="st-bars" fill="#39ff14">
        {Array.from({ length: 30 }, (_, i) => (
          <rect key={i} x={323 + i * 12} y={300 + ((i * 29) % 37)} width="6" height={64 - ((i * 29) % 37)} style={{ animationDelay: `${(i % 7) * -0.17}s` }} />
        ))}
      </g>

      {/* side towers */}
      {[268, 714].map((x) => (
        <g key={x}>
          <rect x={x} y="92" width="18" height="400" fill="#0b0e0b" />
          <path d={Array.from({ length: 13 }, (_, i) => `M${x} ${96 + i * 30}l18 30m-18 0l18 -30`).join("")} stroke="#2b322b" strokeWidth="1.5" fill="none" />
          {[140, 220, 300, 380].map((y, i) => (
            <rect key={y} className="st-tube" x={x + 6} y={y} width="6" height="48" rx="3" fill="#39ff14" style={{ animationDelay: `${i * -0.45}s` }} />
          ))}
        </g>
      ))}

      {/* truss */}
      <path d="M240 92H760M240 112H760" stroke="#2b322b" strokeWidth="4" />
      <path d={Array.from({ length: 26 }, (_, i) => `M${240 + i * 20} 92l10 20 10-20`).join("")} stroke="#2b322b" strokeWidth="1.5" fill="none" />

      {/* sweeping beams */}
      {LAMPS.map((l, i) => (
        <g
          key={l.x}
          className="st-lamp"
          style={{ transformOrigin: `${l.x}px 112px`, "--from": `${l.from}deg`, "--to": `${l.to}deg`, animationDuration: `${l.dur}s` } as React.CSSProperties}
        >
          <g className="st-flicker" style={{ animationDelay: `${i * -0.7}s`, animationDuration: `${2.3 + (i % 3) * 0.8}s` }}>
            <path d={`M${l.x - 5} 118L${l.x - 46} 560h92L${l.x + 5} 118z`} fill="url(#st-beam)" opacity="0.55" />
            <path d={`M${l.x - 2} 118L${l.x - 12} 540h24L${l.x + 2} 118z`} fill="url(#st-beam)" />
          </g>
          <rect x={l.x - 9} y="108" width="18" height="14" rx="4" fill="#111511" stroke="#39453a" />
          <circle cx={l.x} cy="122" r="4" fill="#d8ffd0" />
        </g>
      ))}

      {/* crossing lasers */}
      <g className="st-lasers" stroke="#39ff14" strokeWidth="1.2">
        <path d="M277 380L560 40M277 380L690 90M723 380L440 40M723 380L310 90" />
      </g>

      {/* stage floor */}
      <path d="M210 470H790L900 600H100z" fill="#070a07" />
      <path d="M210 470H790" stroke="#39ff14" strokeWidth="3" />
      <path d="M330 470L270 600M440 470L420 600M560 470L580 600M670 470L730 600" stroke="#173d10" strokeWidth="1.5" />
      <ellipse cx="500" cy="540" rx="170" ry="40" fill="url(#st-glow)" />

      {/* crowd */}
      <g fill="#000">
        {CROWD.map((p) => (
          <g key={p.x} className={p.hand ? "st-jump" : undefined}>
            <circle cx={p.x} cy={p.y} r={p.r} />
            <rect x={p.x - p.r * 1.5} y={p.y + p.r - 2} width={p.r * 3} height="40" rx={p.r} />
            {p.hand && <path d={`M${p.x + p.r} ${p.y + 14}l9 -34`} stroke="#000" strokeWidth="6" strokeLinecap="round" />}
          </g>
        ))}
      </g>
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
      setSize(Math.round(Math.max(120, Math.min(width * 0.54, height * 0.44, 300))));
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
