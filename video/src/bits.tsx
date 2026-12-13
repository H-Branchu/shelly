import { createElement, useMemo, type CSSProperties, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AstroRig } from "../../src/astro/AstroRig";
import { standaloneShellySvg } from "../../src/share/shellySnapshot";
import type { ShellyBaseState } from "../../src/shelly/types";
import { Person, type PersonProps } from "./People";
import { clamp01, inOutCubic, kf, lerp, seg } from "./lib";
import type { View } from "./World";
import { lookAt } from "./World";
import { H, W } from "./lib";

/** A camera path: [time, centre x, centre y, width] keyframes. */
export function camera(t: number, frames: ReadonlyArray<readonly [number, number, number, number]>): View {
  const pick = (i: 1 | 2 | 3) => kf(t, frames.map((f) => [f[0], f[i]] as const), inOutCubic);
  return lookAt(pick(1), pick(2), pick(3), W, H);
}

/** Someone walking in a straight line between two map points. */
export function walk(t: number, t0: number, t1: number, from: readonly [number, number], to: readonly [number, number]) {
  const p = seg(t, t0, t1, inOutCubic);
  const moving = t > t0 && t < t1 ? 1 : 0;
  return { x: lerp(from[0], to[0], p), y: lerp(from[1], to[1], p), walk: moving, flip: to[0] < from[0] };
}

/** The noon sun, in film pixels. */
export function Sun({ x, y, r, t, label, opacity = 1 }: { x: number; y: number; r: number; t: number; label?: string; opacity?: number }) {
  const pulse = 1 + 0.05 * Math.sin(t * 3);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0, opacity, zIndex: 12 }}>
      <svg width={r * 4} height={r * 4} viewBox="-2 -2 4 4" style={{ position: "absolute", left: -r * 2, top: -r * 2, overflow: "visible" }}>
        <circle r={1.7 * pulse} fill="#ffe600" opacity="0.12" />
        <circle r={1.3 * pulse} fill="#ffe600" opacity="0.18" />
        <g transform={`rotate(${t * 14})`} stroke="#ffe600" strokeWidth="0.09" strokeLinecap="round">
          {Array.from({ length: 12 }, (_, i) => (
            <line key={i} x1="0" y1="-1.18" x2="0" y2={-1.42 - 0.08 * Math.sin(t * 4 + i)} transform={`rotate(${i * 30})`} />
          ))}
        </g>
        <circle r={pulse} fill="#ffe600" />
        <circle r={0.82 * pulse} fill="#fff3a0" opacity="0.6" />
      </svg>
      {label && (
        <div style={{ position: "absolute", left: -r, top: -r * 0.42, width: r * 2, textAlign: "center", fontSize: r * 0.52, fontWeight: 900, color: "#050509", letterSpacing: -1 }}>{label}</div>
      )}
    </div>
  );
}

/** A speech or thought bubble above a map point, in film pixels. */
export function Bubble({ x, y, p, children, tone = "#f4f4f6", color = "#050509", size = 30 }: { x: number; y: number; p: number; children: ReactNode; tone?: string; color?: string; size?: number }) {
  const s = clamp01(p);
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%, -100%) scale(${s})`, transformOrigin: "50% 100%", opacity: s, zIndex: 14 }}>
      <div style={{ background: tone, color, fontWeight: 900, fontSize: size, padding: "10px 20px", borderRadius: 24, whiteSpace: "nowrap", boxShadow: "0 8px 30px rgba(0,0,0,0.5)" }}>{children}</div>
      <div style={{ width: 0, height: 0, margin: "0 auto", borderLeft: "12px solid transparent", borderRight: "12px solid transparent", borderTop: `16px solid ${tone}` }} />
    </div>
  );
}

/** A chip that flies from one screen point to another along an arc, then stays. */
export function Fly({ t, at, dur = 0.8, from, to, children, style }: { t: number; at: number; dur?: number; from: readonly [number, number]; to: readonly [number, number]; children: ReactNode; style?: CSSProperties }) {
  if (t < at) return null;
  const p = seg(t, at, at + dur, inOutCubic);
  const x = lerp(from[0], to[0], p);
  const y = lerp(from[1], to[1], p) - Math.sin(Math.PI * p) * 140;
  const pop = seg(t, at, at + 0.25);
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%, -50%) scale(${0.4 + 0.6 * pop})`, opacity: pop, zIndex: 16, ...style }}>{children}</div>
  );
}

/** Rings spreading out from a map point (a tap, an SOS), drawn in map units. */
export function Ripple({ x, y, t, at, color, r = 14, count = 3, every = 0.35 }: { x: number; y: number; t: number; at: number; color: string; r?: number; count?: number; every?: number }) {
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const p = clamp01((t - at - i * every) / 0.9);
        if (p <= 0 || p >= 1) return null;
        return <circle key={i} cx={x} cy={y} r={r * p} fill="none" stroke={color} strokeWidth={1.2 * (1 - p) + 0.2} opacity={1 - p} />;
      })}
    </g>
  );
}

/** A stat chip in the app's style. */
export function Stat({ label, value, note, tone = "#00ff00" }: { label: string; value: string; note: string; tone?: string }) {
  return (
    <div style={{ width: 390, padding: "14px 20px", borderRadius: 22, background: "rgba(13,13,19,0.96)", border: `2px solid ${tone}`, boxShadow: `0 0 26px ${tone}55, 0 10px 30px rgba(0,0,0,0.5)` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ fontSize: 19, fontWeight: 900, letterSpacing: 1.6, color: tone }}>{label}</span>
        <span style={{ fontSize: 36, fontWeight: 900 }}>{value}</span>
      </div>
      <div style={{ fontSize: 17, color: "#a3a3ad", fontWeight: 600 }}>{note}</div>
    </div>
  );
}

/** One of the simple festival people, drawn outside the map (film pixels). */
export function Figure({ size = 120, style, ...p }: Omit<PersonProps, "x" | "y"> & { size?: number; style?: CSSProperties }) {
  return (
    <svg width={size} height={size * 1.15} viewBox="-8 -17.5 16 18.4" style={{ overflow: "visible", ...style }}>
      <Person x={0} y={0} {...p} />
    </svg>
  );
}

/** The astronaut as a flat picture, the same way the app draws him on a story card. */
export function useShellyPicture(state: ShellyBaseState = "idle"): string {
  return useMemo(() => {
    const svg = standaloneShellySvg(renderToStaticMarkup(createElement(AstroRig, { state, action: null })), 320);
    return svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : "";
  }, [state]);
}

/** A card in the app's notification style. */
export function Note({ title, body, tone = "#00ff00", width = 760 }: { title: string; body: string; tone?: string; width?: number }) {
  return (
    <div style={{ width, padding: "18px 26px", borderRadius: 26, background: "rgba(13,13,19,0.97)", border: `2px solid ${tone}`, boxShadow: `0 0 30px ${tone}44, 0 14px 40px rgba(0,0,0,0.55)` }}>
      <div style={{ fontSize: 19, fontWeight: 900, letterSpacing: 2, color: tone, textTransform: "uppercase" }}>{title}</div>
      <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.15, marginTop: 4 }}>{body}</div>
    </div>
  );
}
