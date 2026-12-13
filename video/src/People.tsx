import type { ReactNode } from "react";
import { lerp, seeded } from "./lib";

export type Face = "smile" | "flat" | "sad" | "hot" | "wow";

export type PersonProps = {
  x: number;
  y: number;
  /** Time in seconds: drives the walk cycle and small motions. */
  t: number;
  /** Shirt colour. */
  color: string;
  hair?: string;
  skin?: string;
  /** Size multiplier; 1 is about 13 map units tall. */
  s?: number;
  /** 0 standing, 1 walking. */
  walk?: number;
  face?: Face;
  /** 0 fine, 1 sunburned. */
  burn?: number;
  sweat?: boolean;
  /** Faces left when true. */
  flip?: boolean;
  /** Wears the cashless wristband. */
  band?: boolean;
  /** 0 arm down, 1 arm raised forward (tapping, waving, holding a phone). */
  arm?: number;
  holding?: "bottle" | "empty" | "phone" | "can" | null;
  opacity?: number;
  children?: ReactNode;
};

const LINE = "#07090b";

function mix(a: string, b: string, p: number): string {
  const h = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [h(a), h(b)];
  return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], p))).join(",")})`;
}

/** A basic festival-goer, drawn standing on (x, y). Simple on purpose: the app is the star. */
export function Person({
  x,
  y,
  t,
  color,
  hair = "#2b1d12",
  skin = "#f1c8a0",
  s = 1,
  walk = 0,
  face = "smile",
  burn = 0,
  sweat = false,
  flip = false,
  band = false,
  arm = 0,
  holding = null,
  opacity = 1,
  children,
}: PersonProps) {
  const swing = Math.sin(t * 9) * 1.3 * walk;
  const bob = Math.abs(Math.sin(t * 9)) * 0.35 * walk;
  const tone = mix(skin, "#ff5a3c", burn * 0.85);
  // The raised arm reaches forward and up.
  const hand: [number, number] = [lerp(2.9 - swing * 0.6, 5.2, arm), lerp(-4.6, -8.4, arm)];
  return (
    <g transform={`translate(${x} ${y}) scale(${(flip ? -1 : 1) * s} ${s})`} opacity={opacity}>
      <ellipse cx="0" cy="0.3" rx="3.4" ry="0.9" fill="#000" opacity="0.45" />
      <g transform={`translate(0 ${-bob})`} stroke={LINE} strokeWidth="0.35" strokeLinecap="round" strokeLinejoin="round">
        {/* legs */}
        <path d={`M-1.1 -4.6L${-1.1 - swing} 0`} stroke="#1b1f24" strokeWidth="1.7" />
        <path d={`M1.1 -4.6L${1.1 + swing} 0`} stroke="#1b1f24" strokeWidth="1.7" />
        {/* back arm */}
        <path d={`M-2.3 -8.3L${-2.9 + swing * 0.6} -4.6`} stroke={tone} strokeWidth="1.2" />
        {/* torso */}
        <rect x="-2.5" y="-9.4" width="5" height="5.4" rx="1.7" fill={color} />
        {/* front arm */}
        <path d={`M2.3 -8.3L${hand[0]} ${hand[1]}`} stroke={tone} strokeWidth="1.2" />
        {band && <circle cx={lerp(2.3, hand[0], 0.82)} cy={lerp(-8.3, hand[1], 0.82)} r="0.8" fill="#00ff00" stroke={LINE} strokeWidth="0.25" />}
        {holding === "bottle" && (
          <g transform={`translate(${hand[0]} ${hand[1]})`}>
            <rect x="-0.7" y="-3" width="1.4" height="3.2" rx="0.5" fill="#7cc4ff" />
            <rect x="-0.4" y="-3.6" width="0.8" height="0.7" fill="#fff" />
          </g>
        )}
        {holding === "empty" && (
          <g transform={`translate(${hand[0]} ${hand[1]}) rotate(150)`}>
            <rect x="-0.7" y="-3" width="1.4" height="3.2" rx="0.5" fill="none" stroke="#9fb4c4" strokeWidth="0.3" />
          </g>
        )}
        {holding === "can" && (
          <g transform={`translate(${hand[0]} ${hand[1]})`}>
            <rect x="-0.7" y="-2.6" width="1.4" height="2.8" rx="0.3" fill="#ffe600" />
          </g>
        )}
        {holding === "phone" && (
          <g transform={`translate(${hand[0]} ${hand[1]})`}>
            <rect x="-0.9" y="-2.8" width="1.8" height="3.2" rx="0.4" fill="#0d0d13" stroke="#00ff00" strokeWidth="0.25" />
          </g>
        )}
        {/* head */}
        <circle cx="0" cy="-11.6" r="2.4" fill={tone} />
        <path d="M-2.4 -11.9a2.4 2.4 0 0 1 4.8 0q-1.2-1.4-2.6-1.1t-2.2 1.1z" fill={hair} />
        {/* face */}
        <g stroke="none" fill={LINE}>
          <circle cx="0.2" cy="-11.4" r="0.3" />
          <circle cx="1.5" cy="-11.4" r="0.3" />
        </g>
        <g fill="none" stroke={LINE} strokeWidth="0.3">
          {face === "smile" && <path d="M0.1 -10.5q0.8 0.7 1.5 0" />}
          {face === "flat" && <path d="M0.2 -10.3h1.3" />}
          {face === "sad" && <path d="M0.1 -10.1q0.8-0.7 1.5 0" />}
          {face === "hot" && <ellipse cx="0.85" cy="-10.2" rx="0.5" ry="0.4" fill="#5a1d12" />}
          {face === "wow" && <circle cx="0.85" cy="-10.2" r="0.45" fill="#5a1d12" />}
        </g>
      </g>
      {sweat &&
        [0, 1, 2].map((i) => {
          const p = (t * 1.2 + i / 3) % 1;
          return <path key={i} d="M0 0q0.6 0.9 0 1.3q-0.6-0.4 0-1.3z" fill="#7cc4ff" opacity={1 - p} transform={`translate(${-3 + i * 3} ${-14 + p * 4})`} />;
        })}
      {children}
    </g>
  );
}

const SHIRTS = ["#ff2bd6", "#19e3ff", "#ffe600", "#8b5cff", "#ff5a3c", "#3dff8f", "#f4f4f6", "#3a86ff"];
const HAIRS = ["#2b1d12", "#0d0d13", "#c8922e", "#7a3b1d", "#e8e0d0"];
const SKINS = ["#f1c8a0", "#d9a273", "#a8744a", "#f6d7ba"];

export type Extra = { x: number; y: number; color: string; hair: string; skin: string; phase: number; dx: number; dy: number; s: number };

/** A background crowd scattered round a point: small, slow, and always the same. */
export function makeCrowd(seed: number, n: number, cx: number, cy: number, rx: number, ry: number): Extra[] {
  const r = seeded(seed);
  return Array.from({ length: n }, () => {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    return {
      x: cx + Math.cos(a) * d * rx,
      y: cy + Math.sin(a) * d * ry,
      color: SHIRTS[Math.floor(r() * SHIRTS.length)],
      hair: HAIRS[Math.floor(r() * HAIRS.length)],
      skin: SKINS[Math.floor(r() * SKINS.length)],
      phase: r() * 10,
      dx: (r() - 0.5) * 3,
      dy: (r() - 0.5) * 2,
      s: 0.5 + r() * 0.12,
    };
  }).sort((a, b) => a.y - b.y);
}

export function Crowd({ people, t, opacity = 0.75 }: { people: Extra[]; t: number; opacity?: number }) {
  return (
    <g opacity={opacity}>
      {people.map((p, i) => (
        <Person
          key={i}
          x={p.x + Math.sin(t * 0.35 + p.phase) * p.dx}
          y={p.y + Math.cos(t * 0.3 + p.phase) * p.dy}
          t={t + p.phase}
          color={p.color}
          hair={p.hair}
          skin={p.skin}
          s={p.s}
          walk={0.5}
          flip={Math.cos(t * 0.35 + p.phase) * p.dx < 0}
        />
      ))}
    </g>
  );
}

/** The four friends who carry the story. */
export const CREW = [
  { name: "Ana", color: "#ff2bd6", hair: "#2b1d12", skin: "#f1c8a0" },
  { name: "Radu", color: "#19e3ff", hair: "#0d0d13", skin: "#d9a273" },
  { name: "Ioana", color: "#ffe600", hair: "#c8922e", skin: "#f6d7ba" },
  { name: "Vlad", color: "#8b5cff", hair: "#7a3b1d", skin: "#a8744a" },
] as const;
