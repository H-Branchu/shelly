/** Small maths for animating as a pure function of time (seconds). */

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

export type Ease = (p: number) => number;
export const linear: Ease = (p) => p;
export const outCubic: Ease = (p) => 1 - (1 - p) ** 3;
export const inCubic: Ease = (p) => p ** 3;
export const inOutCubic: Ease = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
export const outExpo: Ease = (p) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p));
export const outBack: Ease = (p) => 1 + 2.70158 * (p - 1) ** 3 + 1.70158 * (p - 1) ** 2;
export const inOutSine: Ease = (p) => -(Math.cos(Math.PI * p) - 1) / 2;

/** 0 before `a`, 1 after `b`, eased in between. */
export const seg = (t: number, a: number, b: number, ease: Ease = outCubic) => ease(clamp01((t - a) / (b - a)));

/** Animate from one value to another between two times. */
export const tween = (t: number, a: number, b: number, from: number, to: number, ease: Ease = outCubic) =>
  lerp(from, to, seg(t, a, b, ease));

/** 1 while inside [a, b], fading in and out over `fade` seconds. */
export const during = (t: number, a: number, b: number, fade = 0.3) =>
  Math.min(seg(t, a, a + fade, linear), 1 - seg(t, b - fade, b, linear));

/** Keyframes: [time, value][] with the same easing between each pair. */
export function kf(t: number, frames: ReadonlyArray<readonly [number, number]>, ease: Ease = inOutCubic): number {
  if (t <= frames[0][0]) return frames[0][1];
  for (let i = 1; i < frames.length; i++) {
    const [t1, v1] = frames[i];
    if (t <= t1) {
      const [t0, v0] = frames[i - 1];
      return lerp(v0, v1, ease(clamp01((t - t0) / (t1 - t0))));
    }
  }
  return frames[frames.length - 1][1];
}

/** Repeatable random numbers, so every render of the film is identical. */
export function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/** Film size and speed. */
export const W = 1920;
export const H = 1080;
export const FPS = 30;

/** Palette, taken from the app's theme. */
export const NEON = "#00ff00";
export const INK = "#f4f4f6";
export const SOFT = "#a3a3ad";
export const BG = "#050509";
export const PINK = "#ff2bd6";
export const CYAN = "#19e3ff";
export const YELLOW = "#ffe600";
export const RED = "#ff5a3c";
