import type { CSSProperties } from "react";
import type { HatId, ShellyActionAnimation, ShellyBaseState, WardrobeSelection } from "../shelly/types";
import { ShellyGlasses, ShellyHat } from "../shelly/Wardrobe";
import { HAND, useAstroMotion } from "./useAstroMotion";

/** Trim colour per mood. */
const TINT: Record<ShellyBaseState, string> = {
  idle: "#39ff14",
  hyper: "#c6ff00",
  sunburnt: "#ff7a1a",
  dry: "#ffc21a",
  sleepy: "#2a9d5c",
  sad: "#39ff14",
  fat: "#8dff6a",
  drunk: "#b04cff",
  low_health: "#ff2e45",
};

const LINE = "#07090b";
const GLOW = "var(--tint)";
const VISOR = "M117 98c0-29 17-45 43-45s43 16 43 45c0 25-17 39-43 39s-43-14-43-39z";

type Pt = [number, number];

/** Each hat as drawn: how wide its body is and where its bottom edge sits, plus how wide to wear it. */
const HAT_FIT: Record<Exclude<HatId, "none">, { width: number; bottom: number; wear: number }> = {
  bucket: { width: 151, bottom: 90, wear: 88 },
  crown: { width: 108, bottom: 74, wear: 72 },
  beanie: { width: 128, bottom: 80, wear: 86 },
  cap: { width: 132, bottom: 86, wear: 84 },
  sailor: { width: 130, bottom: 92, wear: 86 },
  wizard: { width: 156, bottom: 87, wear: 86 },
};

/** Shrink a hat to the helmet and sit its rim on the curve of the dome, like a hat on a ball. */
function hatTransform(hat: Exclude<HatId, "none">) {
  const { width, bottom, wear } = HAT_FIT[hat];
  const scale = wear / width;
  // where the helmet (centre 160, 94, radius 59) is exactly as wide as the hat
  const rim = 94 - Math.sqrt(59 * 59 - (wear / 2) ** 2);
  return `translate(160 ${(rim + 3).toFixed(1)}) scale(${scale.toFixed(3)}) translate(-160 ${-bottom})`;
}

/** A padded suit segment: outline, fabric, a lit side and a green rim light. */
function Segment({ from, to, width }: { from: Pt; to: Pt; width: number }) {
  const line = (n: number) => `M${from[0] + n} ${from[1]}L${to[0] + n} ${to[1]}`;
  return (
    <g fill="none" strokeLinecap="round">
      <path d={line(0)} stroke={LINE} strokeWidth={width + 4} />
      <path d={line(0)} stroke="#8b949e" strokeWidth={width} />
      <path d={line(-width * 0.1)} stroke="#d5dade" strokeWidth={width * 0.72} />
      <path d={line(-width * 0.2)} stroke="#f6f8f9" strokeWidth={width * 0.28} />
      <path d={line(width * 0.38)} stroke={GLOW} strokeWidth="1.6" opacity="0.55" />
    </g>
  );
}

/** A ring round a limb, partway between two joints. */
function Ring({ from, to, at, width, metal = false }: { from: Pt; to: Pt; at: number; width: number; metal?: boolean }) {
  const x = from[0] + (to[0] - from[0]) * at;
  const y = from[1] + (to[1] - from[1]) * at;
  const angle = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI - 90;
  const h = metal ? 10 : 4;
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <rect x={-width / 2 - 2} y={-h / 2} width={width + 4} height={h} rx={h / 2} fill={metal ? "url(#ar-metal)" : "#aab2bb"} stroke={LINE} strokeWidth="1.5" />
      {metal && <rect x={-width / 2} y={-1.2} width={width} height="2.4" rx="1.2" fill={GLOW} />}
    </g>
  );
}

/**
 * Left and right legs are the same drawing, mirrored by `out`.
 * Seated, seen from the front: the thighs point at the viewer, so they look
 * short and splay outwards, and the shins hang down from the knees.
 */
function Leg({ x, out, seated = false }: { x: number; out: number; seated?: boolean }) {
  const hip: Pt = [x, 236];
  const knee: Pt = seated ? [x + out * 15, 250] : [x + out * 3, 264];
  const ankle: Pt = seated ? [x + out * 17, 276] : [x + out * 5, 292];
  const boot = x + out * (seated ? 18 : 6);
  const lift = seated ? -16 : 0;
  return (
    <>
      <Segment from={hip} to={knee} width={31} />
      <Segment from={knee} to={ankle} width={28} />
      <Ring from={hip} to={knee} at={0.45} width={31} />
      <rect x={knee[0] - 13} y={knee[1] - 10} width="26" height="21" rx="7" fill="url(#ar-dark)" stroke={LINE} strokeWidth="2" />
      <rect x={knee[0] - 8} y={knee[1] - 2} width="16" height="3.5" rx="1.75" fill={GLOW} />
      <Ring from={knee} to={ankle} at={0.85} width={29} metal />
      {/* boot */}
      <g transform={`translate(0 ${lift})`}>
      <path d={`M${boot - 19} 312v-9q0-13 19-13t19 13v9z`} fill="url(#ar-shell)" stroke={LINE} strokeWidth="2" />
      <path d={`M${boot - 9} 296h18M${boot - 10} 301h20M${boot - 11} 306h22`} stroke="#22272d" strokeWidth="2.4" strokeLinecap="round" />
      <path d={`M${boot - 22} 310h44v5q0 6-7 6h-30q-7 0-7-6z`} fill="#111418" stroke={LINE} strokeWidth="2" />
      <rect x={boot - 22} y="309.5" width="44" height="3" rx="1.5" fill={GLOW} />
      <path d={`M${boot - 15} 317h6M${boot - 3} 317h6M${boot + 9} 317h6`} stroke="#3a424a" strokeWidth="2" />
      </g>
    </>
  );
}

function Glove({ x, y, side, grip = false }: { x: number; y: number; side: 1 | -1; grip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${side} 1)`}>
      {[-7.5, -2.5, 2.5, 7.5].map((f) => (
        <rect key={f} x={f - 2.6} y="6" width="5.2" height={grip ? 7 : 14} rx="2.6" fill="#14171b" stroke={LINE} strokeWidth="1.2" />
      ))}
      <rect x="-16" y="0" width="8" height="15" rx="4" transform="rotate(30 -12 6)" fill="#1b1f24" stroke={LINE} strokeWidth="1.2" />
      <rect x="-12" y="-7" width="24" height="20" rx="8" fill="url(#ar-dark)" stroke={LINE} strokeWidth="2" />
      <path d="M-7 1h14" stroke="#4a525b" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

/** What the astronaut holds while eating or drinking. */
function Prop({ action }: { action: ShellyActionAnimation | null }) {
  const [x, y] = HAND;
  if (action === "drink_water")
    return (
      <g transform={`translate(${x} ${y})`}>
        <path d="M2 -12L-7 -40L-19 -47" fill="none" stroke={LINE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M2 -12L-7 -40L-19 -47" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-13 -30h28l-4 38q0 4-4 4h-12q-4 0-4-4z" fill="#dff2ff" fillOpacity="0.45" />
        <path className="ar-water" d="M-11 -20h24l-3 27q0 3-3 3h-12q-3 0-3-3z" fill="#3aa0ff" />
        <path d="M-13 -30h28l-4 38q0 4-4 4h-12q-4 0-4-4z" fill="none" stroke="#eaf7ff" strokeWidth="2.4" strokeLinejoin="round" />
        <ellipse cx="1" cy="-30" rx="14" ry="3.5" fill="none" stroke="#fff" strokeWidth="2" />
        <path d="M-8 -26l2 29" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
      </g>
    );
  if (action === "drink_potion")
    return (
      <g transform={`translate(${x} ${y})`}>
        <path d="M-5 -30h10v12l11 20q3 9-7 9h-18q-10 0-7-9l11-20z" fill="#e7d4ff" fillOpacity="0.8" stroke={LINE} strokeWidth="2" />
        <path d="M-12 -2h24l4 8q1 4-5 4h-22q-6 0-5-4z" fill="#b04cff" />
        <rect x="-7" y="-34" width="14" height="6" rx="2" fill="#c9a24a" stroke={LINE} strokeWidth="1.5" />
      </g>
    );
  return null;
}

/** A face on the visor's display, for the moods that need one. */
function VisorFace({ kind }: { kind: "cry" | "drunk" | "thirsty" }) {
  if (kind === "cry")
    return (
      <g fill="none" stroke={GLOW} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M122 88l18-6M198 88l-18-6" />
        <path d="M125 98q10 8 20 0M175 98q10 8 20 0" />
        <path d="M150 124q10-8 20 0" />
      </g>
    );
  if (kind === "drunk")
    return (
      <g fill="none" stroke={GLOW} strokeWidth="3.5" strokeLinecap="round">
        <ellipse cx="124" cy="112" rx="11" ry="6" fill="#ff5d8f" stroke="none" opacity="0.65" />
        <ellipse cx="196" cy="112" rx="11" ry="6" fill="#ff5d8f" stroke="none" opacity="0.65" />
        <path className="ar-spin" d="M147 94a9 9 0 1 1-9-9a6.5 6.5 0 1 1-6.5 6.5a4 4 0 1 1 4 4" />
        <path d="M172 99q10-9 20 0" />
        <circle cx="182" cy="101" r="2.5" fill={GLOW} stroke="none" />
        <path d="M142 122q6-7 12 0t12 0 12 0" />
      </g>
    );
  // thirsty: worried eyes fixed on the glass he is imagining, a dry mouth, a bead of sweat
  return (
    <g fill="none" stroke={GLOW} strokeWidth="3.5" strokeLinecap="round">
      <path d="M121 85l19-6M199 85l-19-6" />
      <circle cx="133" cy="99" r="8.5" />
      <circle cx="187" cy="99" r="8.5" />
      <circle cx="136.5" cy="95.5" r="3.6" fill={GLOW} stroke="none" />
      <circle cx="190.5" cy="95.5" r="3.6" fill={GLOW} stroke="none" />
      <path d="M148 123q6-5 12 0t12 0" />
      <path className="ar-sweat" d="M197 60c4 6 5 9 0 12c-5-3-4-6 0-12z" fill="#7cc4ff" stroke="none" />
    </g>
  );
}

/** What he cannot stop thinking about. */
function ThoughtOfWater() {
  return (
    <g className="ar-think">
      <circle cx="210" cy="38" r="4.5" fill="#fff" stroke={LINE} strokeWidth="1.5" />
      <circle cx="224" cy="22" r="7" fill="#fff" stroke={LINE} strokeWidth="1.5" />
      <path d="M232-14a20 20 0 0 1 22-24a22 22 0 0 1 38 4a18 18 0 0 1 8 32a20 20 0 0 1-26 14a22 22 0 0 1-34-6a16 16 0 0 1-8-20z" fill="#fff" stroke={LINE} strokeWidth="2" />
      <g transform="translate(266 -12)">
        <path d="M-13-19h26l-4 34q0 4-4 4h-10q-4 0-4-4z" fill="#e4f4ff" stroke={LINE} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M-11-7h22l-3 21q0 3-3 3h-10q-3 0-3-3z" fill="#3aa0ff" />
        <path d="M-7-14l1.5 24" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M18-22l5-6M22-12h7M-18-22l-5-6" stroke="#3aa0ff" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </g>
  );
}

/** A few tears rolling down the glass and dripping off the helmet. */
function Tears() {
  return (
    <g fill="#7cc4ff" stroke="#07090b" strokeWidth="1.2">
      {[[135, 0], [185, 0.6], [135, 1.2], [185, 1.8]].map(([x, delay]) => (
        <path
          key={`${x}-${delay}`}
          className="ar-tear"
          d={`M${x} 102c5 7 6 11 0 15c-6-4-5-8 0-15z`}
          style={{ animationDelay: `${delay}s` }}
        />
      ))}
    </g>
  );
}

/** A visor full of cracks, with a piece missing. */
function BrokenGlass() {
  return (
    <g>
      <rect className="ar-alarm" x="112" y="48" width="96" height="94" fill="#ff2e45" />
      <path d="M184 76l15 3 4 15-12-4-9 5 1-12z" fill="#000" stroke="#fff" strokeWidth="1.2" />
      <g fill="none" stroke="#fff" strokeLinejoin="round">
        <path strokeWidth="2.2" d="M184 80l-19-9-9-19M184 80l-23 9-17-2-22 9M184 80l-9 20 4 17-9 22M184 80l13-22 2-12M191 94l12 14 3 18M165 71l-24-3-15-12" />
        <path strokeWidth="1" opacity="0.85" d="M171 74l1 12 11 12M161 89l6 13 12 15M157 63l15-4 20 6M144 87l3-18 17-11M175 100l16 8 12 0M141 68l-4 20 9 22 24 7" />
      </g>
    </g>
  );
}

/** Smoke, sparks, scorch marks and a patch: the suit has had enough. */
function Wreckage() {
  return (
    <g>
      <g fill="#0a0c0e" opacity="0.55">
        <path d="M126 160q14-6 17 6t-9 14q-12-2-8-20z" />
        <path d="M178 204q17-3 14 12t-17 9q-9-13 3-21z" />
        <circle cx="152" cy="212" r="5" />
      </g>
      <path d="M206 204q16 18 6 46" fill="none" stroke="#111418" strokeWidth="6" strokeLinecap="round" />
      <path d="M206 204q16 18 6 46" fill="none" stroke="#aab2bb" strokeWidth="3.4" strokeDasharray="2 2.5" />
      <path d="M128 190l9 7-5 6 10 8M186 158l-8 11 7 4-6 10" fill="none" stroke="#14171b" strokeWidth="2" strokeLinejoin="round" />
      <g transform="rotate(-24 176 196)">
        <rect x="163" y="190" width="26" height="12" rx="2" fill="#8d959e" stroke="#07090b" strokeWidth="1.5" />
        <path d="M167 190v12M185 190v12" stroke="#07090b" />
      </g>
      {[[106, 150, 0], [214, 156, 0.9], [112, 140, 1.7]].map(([x, y, delay]) => (
        <circle key={x} className="ar-smoke" cx={x} cy={y} r="11" fill="#7b838c" style={{ animationDelay: `${delay}s` }} />
      ))}
      {[[132, 204, 0], [199, 150, 0.55]].map(([x, y, delay]) => (
        <path key={x} className="ar-spark" style={{ animationDelay: `${delay}s` }} d={`M${x} ${y}l-9-7M${x} ${y}l11-4M${x} ${y}l-3 12M${x} ${y}l8 8M${x} ${y}l1-12`} stroke="#ffd34d" strokeWidth="2.4" strokeLinecap="round" />
      ))}
    </g>
  );
}

/** Big side thrusters and the fire coming out of them. */
function Boosters() {
  return (
    <g>
      <ellipse className="ar-jets" cx="160" cy="348" rx="126" ry="17" fill="var(--tint)" opacity="0.4" />
      {[1, -1].map((side) => (
        <g key={side} transform={side === 1 ? undefined : "translate(320 0) scale(-1 1)"}>
          <g transform="translate(90 190) scale(0.88) translate(-90 -190) rotate(20 90 214)">
            <g className="ar-flame">
              <path d="M68 214q-24 62 22 150 46-88 22-150z" fill="var(--tint)" opacity="0.45" />
              <path d="M75 214q-12 50 15 116 27-66 15-116z" fill="var(--tint)" />
              <path d="M82 214q-4 34 8 72 12-38 8-72z" fill="#fff" />
            </g>
            <rect x="72" y="160" width="36" height="46" rx="12" fill="url(#ar-metal)" stroke="#07090b" strokeWidth="2" />
            <path d="M70 204h40l5 14h-50z" fill="url(#ar-dark)" stroke="#07090b" strokeWidth="2" />
            <rect x="74" y="178" width="32" height="5" fill="var(--tint)" />
          </g>
          {[[44, 262, 0], [62, 300, 0.25], [30, 226, 0.4]].map(([x, y, delay]) => (
            <circle key={y} className="ar-ember" cx={x} cy={y} r="4" fill="var(--tint)" style={{ animationDelay: `${delay}s` }} />
          ))}
        </g>
      ))}
    </g>
  );
}

/** Effects round the helmet, one set per mood or action. */
function Effects({ state, action }: { state: ShellyBaseState; action: ShellyActionAnimation | null }) {
  const sleepy = state === "sleepy" || action === "become_sleepy";
  return (
    <g>
      {sleepy && (
        <g fill={GLOW} fontWeight="900">
          {[[222, 66, 16], [240, 46, 21], [260, 22, 27]].map(([x, y, s], i) => (
            <text key={x} x={x} y={y} fontSize={s} className="ar-rise" style={{ animationDelay: `${i * 0.45}s` }}>Z</text>
          ))}
        </g>
      )}
      {(state === "sunburnt" || action === "get_burnt") && (
        <g fill="none" stroke="#ff9a4a" strokeWidth="4" strokeLinecap="round">
          {[[92, 80], [120, 46], [200, 46], [228, 80]].map(([x, y], i) => (
            <path key={x} d={`M${x} ${y}q-8-10 0-20t0-20`} className="ar-rise" style={{ animationDelay: `${i * 0.3}s` }} />
          ))}
        </g>
      )}
      {state === "dry" && !action && <ThoughtOfWater />}
      {state === "drunk" && !action && (
        <g>
          <text className="ar-hic" x="226" y="52" fontSize="22" fontWeight="900" fill={GLOW} stroke={LINE} strokeWidth="1">HIC!</text>
          {[[214, 60, 5, 0], [228, 78, 7, 0.6], [206, 84, 4, 1.2]].map(([x, y, r, delay]) => (
            <circle key={x} className="ar-rise" cx={x} cy={y} r={r} fill="none" stroke={GLOW} strokeWidth="2.5" style={{ animationDelay: `${delay}s` }} />
          ))}
        </g>
      )}
      {(state === "drunk" || action === "get_dizzy") && (
        <g className="ar-orbit">
          <ellipse cx="160" cy="28" rx="56" ry="13" fill="none" stroke={GLOW} strokeWidth="2" strokeDasharray="4 8" />
          {[[104, 28], [216, 28], [160, 15]].map(([x, y]) => (
            <path key={x} d={`M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z`} fill="#fff" />
          ))}
        </g>
      )}
      {(state === "hyper" || action === "energy_boost") && (
        <g fill={GLOW} stroke={LINE} strokeWidth="1.5" strokeLinejoin="round">
          {[[72, 92], [246, 110], [70, 200]].map(([x, y], i) => (
            <path key={x} d={`M${x + 8} ${y}l-12 18h8l-8 18 20-23h-9l9-13z`} className="ar-blink" style={{ animationDelay: `${i * 0.2}s` }} />
          ))}
        </g>
      )}
      {action === "eat_food" && (
        <g className="ar-buckle">
          <rect x="151" y="218" width="18" height="14" rx="3" fill="#c9a24a" stroke={LINE} strokeWidth="1.5" />
        </g>
      )}
      {action === "burp" && (
        <g fill="none" stroke="#fff" strokeWidth="3">
          {[9, 17].map((r, i) => (
            <circle key={r} cx="232" cy="120" r={r} className="ar-rise" style={{ animationDelay: `${i * 0.2}s` }} />
          ))}
        </g>
      )}
    </g>
  );
}

type Props = {
  state: ShellyBaseState;
  action: ShellyActionAnimation | null;
  wardrobe?: WardrobeSelection;
  /** "astro" stands him on a stage; "astro-still" is a plain picture that sizes like any image. */
  className?: string;
  style?: CSSProperties;
  /** Draws him sitting, knees apart and shins hanging, for when he rides something. */
  seated?: boolean;
};

/** A detailed 2D astronaut built as a jointed puppet, so every part can move. */
export function AstroRig({ state, action, wardrobe, className = "astro", style, seated = false }: Props) {
  const { bone, prop, torso, belly, foreL, face: faceRef, takeOffHelmet } = useAstroMotion(state, action);
  const jets = state === "hyper" || action === "energy_boost";
  const broken = state === "low_health";
  const sad = state === "sad" && !action; // no tears while he is busy drinking or eating
  const face = action ? null : sad ? "cry" : state === "drunk" ? "drunk" : state === "dry" ? "thirsty" : null;
  const holding = action === "drink_water" || action === "drink_potion";

  return (
    <svg
      className={className}
      viewBox="0 0 320 340"
      role="img"
      aria-label="Shelly the astronaut"
      style={{ ...style, "--tint": TINT[state] } as CSSProperties}
    >
      <defs>
        <radialGradient id="ar-helmet" cx="0.36" cy="0.28" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#dfe4e8" />
          <stop offset="1" stopColor="#6d7680" />
        </radialGradient>
        <linearGradient id="ar-shell" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#9aa3ad" />
        </linearGradient>
        <linearGradient id="ar-suit" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c3c9d0" />
          <stop offset="0.3" stopColor="#f4f6f8" />
          <stop offset="1" stopColor="#7d868f" />
        </linearGradient>
        <linearGradient id="ar-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a414a" />
          <stop offset="1" stopColor="#0d0f12" />
        </linearGradient>
        <linearGradient id="ar-metal" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5d656e" />
          <stop offset="0.35" stopColor="#eef2f5" />
          <stop offset="1" stopColor="#59616a" />
        </linearGradient>
        <linearGradient id="ar-glass" x1="0.1" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#1d3527" />
          <stop offset="0.45" stopColor="#020604" />
          <stop offset="1" stopColor="#0c3a18" />
        </linearGradient>
        <clipPath id="ar-visor">
          <path d={VISOR} />
        </clipPath>
      </defs>

      <g ref={bone("shadow")}>
        <ellipse cx="160" cy="321" rx="72" ry="10" fill="#000" opacity="0.7" />
      </g>

      <g ref={bone("root")}>
        <g ref={bone("legL")}>
          <Leg x={141} out={-1} seated={seated} />
        </g>
        <g ref={bone("legR")}>
          <Leg x={179} out={1} seated={seated} />
        </g>

        <g ref={bone("body")}>
          {jets && <Boosters />}

          {/* backpack, tanks and antenna */}
          <rect x="100" y="142" width="120" height="92" rx="22" fill="url(#ar-shell)" stroke={LINE} strokeWidth="2" />
          {[96, 206].map((x) => (
            <g key={x}>
              <rect x={x} y="160" width="18" height="70" rx="9" fill="url(#ar-metal)" stroke={LINE} strokeWidth="2" />
              <rect x={x} y="190" width="18" height="4" fill={GLOW} />
              <rect x={x + 3} y="229" width="12" height="9" rx="2" fill="url(#ar-dark)" />
            </g>
          ))}
          <path d={broken ? "M212 146l18-44 24 12" : "M212 146l18-44 10-24"} fill="none" stroke="#aeb6bf" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          {!broken && <circle cx="241" cy="75" r="5" fill={GLOW} className="ar-blink" />}

          <g ref={torso}>
          {/* torso */}
          <path d="M122 152q38-18 76 0l2 46-6 34q-34 12-68 0l-6-34z" fill="url(#ar-suit)" stroke={LINE} strokeWidth="2" />
          <g ref={belly} opacity="0">
            <ellipse cx="160" cy="197" rx="41" ry="44" fill="url(#ar-helmet)" stroke={LINE} strokeWidth="2" />
            <path d="M126 184q-5 16 3 30M194 184q5 16-3 30M140 236q20 8 40 0" fill="none" stroke="#6d7680" strokeWidth="1.5" strokeDasharray="4 3" />
            <ellipse cx="141" cy="174" rx="9" ry="5" fill="#fff" transform="rotate(-35 141 174)" />
          </g>
          <path d="M130 196q8 6 4 20M190 196q-8 6-4 20M146 214q14 5 28 0" fill="none" stroke="#8d959e" strokeWidth="1.5" strokeLinecap="round" />
          {/* straps and hoses */}
          <path d="M133 148l6 78M187 148l-6 78" stroke="#171b20" strokeWidth="8" fill="none" />
          <path d="M133 148l6 78M187 148l-6 78" stroke="#59626c" strokeWidth="1.2" strokeDasharray="3 4" fill="none" />
          <path d="M116 206q4 22 30-8M204 206q-4 22-30-8" fill="none" stroke="#111418" strokeWidth="6" strokeLinecap="round" />
          <path d="M116 206q4 22 30-8M204 206q-4 22-30-8" fill="none" stroke="#aab2bb" strokeWidth="3.4" strokeDasharray="2 2.5" />
          {/* chest unit */}
          <rect x="138" y="168" width="44" height="34" rx="7" fill="url(#ar-dark)" stroke="#6d7680" strokeWidth="1.5" />
          <rect x="143" y="173" width="24" height="12" rx="2.5" fill="#04140a" />
          <path className="ar-pulse" d={broken ? "M144 179h22" : "M144 179h5l2-4 4 8 3-6 2 2h6"} fill="none" stroke={GLOW} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="174" cy="179" r="5" fill="url(#ar-metal)" stroke={LINE} />
          {["#ff2e45", "#ffc21a", "#eef2f5"].map((c, i) => (
            <circle key={c} cx={146 + i * 9} cy="194" r="2.6" fill={c} />
          ))}
          <rect x="169" y="192" width="9" height="4" rx="2" fill={GLOW} className="ar-blink" />
          {/* patch */}
          <rect x="176" y="154" width="19" height="11" rx="2.5" fill="#07090a" stroke={GLOW} strokeWidth="1" />
          <text x="185.5" y="162.6" textAnchor="middle" fontSize="8" fontWeight="900" fill="#fff">BP</text>
          {/* belt and pouches */}
          <rect x="125" y="218" width="70" height="15" rx="5" fill="url(#ar-dark)" stroke={LINE} strokeWidth="1.5" />
          <rect x="151" y="218" width="18" height="14" rx="3" fill="#c9a24a" stroke={LINE} strokeWidth="1.5" />
          <rect x="156" y="222" width="8" height="6" rx="1" fill="#3a2f10" />
          {[128, 178].map((x) => (
            <g key={x}>
              <rect x={x} y="224" width="15" height="18" rx="4" fill="url(#ar-dark)" stroke={LINE} strokeWidth="1.5" />
              <path d={`M${x + 2} 230h11`} stroke="#59626c" strokeWidth="1.5" />
            </g>
          ))}

          </g>

          {/* neck ring */}
          <ellipse cx="160" cy="150" rx="39" ry="11" fill="url(#ar-metal)" stroke={LINE} strokeWidth="2" />
          <path d="M122 151q38 17 76 0" fill="none" stroke={GLOW} strokeWidth="2" />

          {/* who is really in the suit: a flat photo, cut out with scissors and stuck on crooked */}
          <g ref={faceRef} display="none">
            <g transform="rotate(-23 150 100)">
              <image href="/joke/selly.png" x="98" y="34" width="104" height="120" />
              <rect x="88" y="52" width="34" height="11" fill="#f3e9c6" opacity="0.85" transform="rotate(-38 105 57)" />
              <rect x="176" y="128" width="30" height="10" fill="#f3e9c6" opacity="0.85" transform="rotate(31 191 133)" />
            </g>
          </g>

          {/* helmet; tap it and he takes it off */}
          <g ref={bone("hat")} onClick={takeOffHelmet} style={{ cursor: "pointer" }}>
            <circle cx="160" cy="94" r="59" fill="url(#ar-helmet)" stroke={LINE} strokeWidth="2.5" />
            <path d="M197 48a59 59 0 0 1-6 96" fill="none" stroke={GLOW} strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
            <path d="M123 48q37-30 74 0" fill="none" stroke="#1c2127" strokeWidth="7" strokeLinecap="round" />
            <rect x="146" y="32" width="28" height="13" rx="4" fill="url(#ar-dark)" stroke={LINE} strokeWidth="1.5" />
            <rect x="152" y="37" width="16" height="3.5" rx="1.75" fill={GLOW} />
            {[103, 217].map((x) => (
              <g key={x}>
                <circle cx={x} cy="96" r="15" fill="url(#ar-dark)" stroke="#aab2bb" strokeWidth="2" />
                <circle cx={x} cy="96" r="8.5" fill="none" stroke={GLOW} strokeWidth="2.5" />
                <circle cx={x} cy="96" r="3.5" fill="url(#ar-metal)" />
              </g>
            ))}
            {broken && (
              <g>
                <path d="M196 30l12 9M203 26l9 12M111 132l9 8" stroke="#59616a" strokeWidth="2.5" strokeLinecap="round" />
                <g transform="rotate(-32 122 52)" fill="#d9c9a3" stroke={LINE} strokeWidth="1.2">
                  <rect x="108" y="48" width="28" height="9" rx="2" />
                  <rect x="117.5" y="38.5" width="9" height="28" rx="2" />
                </g>
              </g>
            )}
            <g ref={bone("glasses")}>
              <path d={VISOR} fill="url(#ar-glass)" stroke={LINE} strokeWidth="9" />
              <path d={VISOR} fill="none" stroke="#c9a24a" strokeWidth="4.5" />
              <g clipPath="url(#ar-visor)">
                {/* the stage lights, mirrored in the glass */}
                <path d="M122 50l12 0 34 92-30 0z" fill={GLOW} opacity="0.14" />
                <path d="M196 56l8 0-30 84-14 0z" fill={GLOW} opacity="0.22" />
                <path d="M115 118q45-13 90 0" fill="none" stroke={GLOW} strokeWidth="1.2" opacity="0.6" />
                <path d="M128 84q6-19 28-22" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.8" />
                <circle cx="129" cy="96" r="3" fill="#fff" opacity="0.7" />
                <circle cx="186" cy="74" r="2" fill="#fff" opacity="0.5" />
                <rect className="ar-glint" x="70" y="40" width="16" height="120" fill="#fff" opacity="0.2" />
                {face && <VisorFace kind={face} />}
                {broken && <BrokenGlass />}
                {state === "sleepy" && <rect x="112" y="48" width="96" height="44" fill="#000" opacity="0.6" />}
              </g>
              {/* glasses, moved up onto the visor */}
              {wardrobe && (
                <g transform="translate(0 -44)">
                  <ShellyGlasses glasses={wardrobe.glasses} />
                </g>
              )}
            </g>
            {/* drawn before the arms, so the tears run under his hands */}
            {sad && <Tears />}
            {/* hats, sat on top of the helmet */}
            {wardrobe && wardrobe.hat !== "none" && (
              <g transform={hatTransform(wardrobe.hat)}>
                <ShellyHat hat={wardrobe.hat} />
              </g>
            )}
          </g>

          {/* left arm */}
          <g ref={bone("armL")}>
            <Segment from={[116, 172]} to={[98, 208]} width={25} />
            {[0.5, 0.64, 0.78].map((at) => (
              <Ring key={at} from={[116, 172]} to={[98, 208]} at={at} width={26} />
            ))}
            <circle cx="117" cy="169" r="17" fill="url(#ar-helmet)" stroke={LINE} strokeWidth="2" />
            <path d="M103 176q14 9 27-1" fill="none" stroke="#1c2127" strokeWidth="3.5" />
            <g ref={foreL}>
              <Segment from={[98, 208]} to={[91, 236]} width={23} />
              <Ring from={[98, 208]} to={[91, 236]} at={0.8} width={24} metal />
              <Glove x={90} y={247} side={1} />
            </g>
          </g>

          {/* right arm: shoulder and elbow, so the hand can reach the visor */}
          <g ref={bone("armR")}>
            <Segment from={[204, 172]} to={[222, 208]} width={25} />
            {[0.5, 0.64, 0.78].map((at) => (
              <Ring key={at} from={[204, 172]} to={[222, 208]} at={at} width={26} />
            ))}
            <circle cx="203" cy="169" r="17" fill="url(#ar-helmet)" stroke={LINE} strokeWidth="2" />
            <path d="M217 176q-14 9-27-1" fill="none" stroke="#1c2127" strokeWidth="3.5" />
            <g ref={bone("forearmR")}>
              <Segment from={[222, 208]} to={[229, 236]} width={23} />
              <Ring from={[222, 208]} to={[229, 236]} at={0.8} width={24} metal />
              <g ref={prop}>
                <g transform="translate(0 -8)">
                  <Prop action={action} />
                </g>
              </g>
              <Glove x={230} y={247} side={-1} grip={holding} />
            </g>
          </g>

          {broken && <Wreckage />}
          <Effects state={state} action={action} />
        </g>
      </g>
    </svg>
  );
}
