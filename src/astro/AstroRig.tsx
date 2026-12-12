import type { ShellyActionAnimation, ShellyBaseState } from "../shelly/types";

/** The visor's accent says how Shelly is doing. */
const TINT: Record<ShellyBaseState, string> = {
  idle: "#39ff14",
  hyper: "#c6ff00",
  sunburnt: "#ff7a1a",
  dry: "#ffc21a",
  sleepy: "#2c6b44",
  sad: "#3aa0ff",
  fat: "#8dff6a",
  drunk: "#c45cff",
  low_health: "#ff2e45",
};

type Props = {
  state: ShellyBaseState;
  action: ShellyActionAnimation | null;
  size: number;
};

const WHITE = "#eceef0";
const SHADE = "#b9bec5";
const LINE = "#0b0d0f";
const DARK = "#1b1f23";

/** A short, round limb: one dark stroke with a lighter one inside it. */
function Limb({ d, width }: { d: string; width: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={LINE} strokeWidth={width + 4} strokeLinecap="round" />
      <path d={d} fill="none" stroke={WHITE} strokeWidth={width} strokeLinecap="round" />
    </>
  );
}

/** A compact astronaut: big helmet, short suit, chunky boots. */
export function AstroRig({ state, action, size }: Props) {
  const tint = TINT[state];
  return (
    <svg
      className={`astro astro-${state}${action ? " astro-action" : ""}`}
      width={size}
      height={Math.round((size * 244) / 200)}
      viewBox="0 0 200 244"
      role="img"
      aria-label="Shelly the astronaut"
    >
      <defs>
        <linearGradient id="as-visor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#05070a" />
          <stop offset="1" stopColor={tint} stopOpacity="0.32" />
        </linearGradient>
      </defs>

      {/* shadow on the floor */}
      <ellipse cx="100" cy="234" rx="58" ry="7" fill="#000" opacity="0.6" />

      <g className="astro-body">
        {/* backpack */}
        <rect x="52" y="110" width="96" height="68" rx="24" fill={DARK} stroke={LINE} strokeWidth="2" />

        {/* legs */}
        <Limb d="M83 176v30" width={26} />
        <Limb d="M117 176v30" width={26} />

        {/* boots */}
        {[83, 117].map((x) => (
          <g key={x}>
            <path d={`M${x - 18} 214q0-13 18-13t18 13v11q0 6-6 6h-24q-6 0-6-6z`} fill={WHITE} stroke={LINE} strokeWidth="2" />
            <path d={`M${x - 18} 223h36v3q0 5-6 5h-24q-6 0-6-5z`} fill={DARK} />
          </g>
        ))}

        {/* arms */}
        <Limb d="M70 132q-18 8-21 34" width={23} />
        <Limb d="M130 132q18 8 21 34" width={23} />
        <circle cx="48" cy="174" r="12" fill={DARK} stroke={LINE} strokeWidth="2" />
        <circle cx="152" cy="174" r="12" fill={DARK} stroke={LINE} strokeWidth="2" />

        {/* torso */}
        <path d="M68 126q32-16 64 0l-4 48q-2 12-28 12t-28-12z" fill={WHITE} stroke={LINE} strokeWidth="2" />
        <path d="M115 122q11 2 17 6l-4 46q-2 9-15 11z" fill={SHADE} />
        <rect x="85" y="139" width="30" height="20" rx="6" fill={DARK} />
        <rect x="91" y="147" width="18" height="4" rx="2" fill={tint} />

        {/* helmet */}
        <g className="astro-head">
          <circle cx="100" cy="68" r="60" fill={WHITE} stroke={LINE} strokeWidth="2" />
          <path d="M126 14a60 60 0 0 1 0 108q22-22 22-54t-22-54z" fill={SHADE} />
          <ellipse cx="44" cy="70" rx="7" ry="17" fill={DARK} />
          <ellipse cx="156" cy="70" rx="7" ry="17" fill={DARK} />
          <rect x="55" y="34" width="90" height="70" rx="35" fill="#05070a" />
          <rect x="55" y="34" width="90" height="70" rx="35" fill="url(#as-visor)" stroke={LINE} strokeWidth="5" />
          <path d="M68 60q5-15 26-17" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.85" />
          {state === "low_health" && (
            <path d="M128 40l-12 20 7 6-13 22M116 60l-12-3" fill="none" stroke="#fff" strokeWidth="1.5" opacity="0.8" />
          )}
        </g>
      </g>
    </svg>
  );
}
