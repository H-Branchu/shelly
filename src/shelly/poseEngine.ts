import type { ShellyActionAnimation, ShellyBaseState } from "./types";

export interface BonePose {
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
}

export interface RigPose {
  root: BonePose;
  body: BonePose;
  armL: BonePose;
  armR: BonePose;
  forearmR: BonePose;
  legL: BonePose;
  legR: BonePose;
  hat: BonePose;
  glasses: BonePose;
  shadow: BonePose;
}

export const BONE_KEYS: (keyof RigPose)[] = [
  "root",
  "body",
  "armL",
  "armR",
  "forearmR",
  "legL",
  "legR",
  "hat",
  "glasses",
  "shadow",
];

export const BONE_PIVOTS: Record<keyof RigPose, [number, number]> = {
  root: [160, 256],
  body: [160, 210],
  armL: [82, 174],
  armR: [238, 174],
  forearmR: [260, 194],
  legL: [134, 214],
  legR: [186, 214],
  hat: [160, 68],
  glasses: [160, 138],
  shadow: [160, 272],
};

export function neutralBone(): BonePose {
  return { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };
}

export function neutralPose(): RigPose {
  return {
    root: neutralBone(),
    body: neutralBone(),
    armL: neutralBone(),
    armR: neutralBone(),
    forearmR: neutralBone(),
    legL: neutralBone(),
    legR: neutralBone(),
    hat: neutralBone(),
    glasses: neutralBone(),
    shadow: neutralBone(),
  };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Smooth 0 -> 1 -> 0 envelope over [start, peakIn, peakOut, end] */
function envelope(
  p: number,
  start: number,
  peakIn: number,
  peakOut: number,
  end: number,
): number {
  if (p <= start || p >= end) return 0;
  if (p < peakIn) return smoothstep(start, peakIn, p);
  if (p > peakOut) return 1 - smoothstep(peakOut, end, p);
  return 1;
}

export function dampBone(cur: BonePose, target: BonePose, alpha: number): void {
  cur.x = lerp(cur.x, target.x, alpha);
  cur.y = lerp(cur.y, target.y, alpha);
  cur.rot = lerp(cur.rot, target.rot, alpha);
  cur.sx = lerp(cur.sx, target.sx, alpha);
  cur.sy = lerp(cur.sy, target.sy, alpha);
}

export function boneToSvgTransform(
  bone: BonePose,
  pivot: [number, number],
): string {
  const [px, py] = pivot;
  return `translate(${(px + bone.x).toFixed(2)} ${(py + bone.y).toFixed(2)}) rotate(${bone.rot.toFixed(2)}) scale(${bone.sx.toFixed(3)} ${bone.sy.toFixed(3)}) translate(${(-px).toFixed(2)} ${(-py).toFixed(2)})`;
}

/**
 * Evaluates the continuous target pose for any of the 8 base states at time `t` (seconds).
 */
export function evaluateStatePose(state: ShellyBaseState, t: number): RigPose {
  const pose = neutralPose();

  switch (state) {
    case "idle": {
      const wave = Math.sin(t * 2.4);
      const bob = (wave + 1) * 0.5;
      pose.body.y = -7 * bob;
      pose.body.sx = 1 - 0.015 * bob;
      pose.body.sy = 1 + 0.025 * bob;
      pose.armL.rot = 10 * bob;
      pose.armR.rot = -10 * bob;
      pose.hat.y = -2.5 * bob;
      pose.hat.rot = -1.5 * bob;
      pose.shadow.sx = 1 - 0.1 * bob;
      break;
    }

    case "sunburnt": {
      const shake = Math.sin(t * 22);
      pose.body.x = shake * 2.4;
      pose.body.y = -1;
      pose.body.rot = shake * 1.4;
      pose.armL.rot = 34;
      pose.armR.rot = -34;
      pose.hat.y = -4;
      pose.hat.rot = -6;
      break;
    }

    case "sleepy": {
      const s = (Math.sin(t * 1.65) + 1) * 0.5;
      pose.body.y = 4 + s * 5;
      pose.body.sx = 1.02 + s * 0.02;
      pose.body.sy = 0.97 - s * 0.03;
      pose.body.rot = 2 - s * 4;
      pose.armL.rot = -16;
      pose.armL.y = 6;
      pose.armR.rot = 16;
      pose.armR.y = 6;
      pose.hat.y = 5;
      pose.hat.rot = 9;
      pose.glasses.y = 4;
      pose.glasses.rot = -4;
      break;
    }

    case "sad": {
      const s = (Math.sin(t * 1.85) + 1) * 0.5;
      pose.body.y = 6 + s * 5;
      pose.body.sx = 0.98 + s * 0.01;
      pose.body.sy = 0.97 - s * 0.02;
      pose.armL.rot = -22;
      pose.armL.y = 10;
      pose.armR.rot = 22;
      pose.armR.y = 10;
      pose.hat.y = 4;
      pose.hat.rot = -7;
      break;
    }

    case "dry": {
      const burst = Math.sin(t * 3.5) > 0.35 ? Math.sin(t * 28) * 2.2 : 0;
      pose.body.x = burst;
      pose.body.sx = 0.96;
      pose.body.sy = 0.98;
      pose.armL.rot = 22;
      pose.armR.rot = -22;
      break;
    }

    case "fat": {
      const s = (Math.sin(t * 2.5) + 1) * 0.5;
      // Noticeable but sane body size increase; arms stay anchored to the shell
      pose.body.y = 4 - s * 2;
      pose.body.sx = 1.18 + s * 0.03;
      pose.body.sy = 1.12 + s * 0.02;
      pose.armL.rot = -12 - s * 6;
      pose.armR.rot = 12 + s * 6;
      pose.shadow.sx = 1.22;
      break;
    }

    case "low_health": {
      const s = (Math.sin(t * 2.2) + 1) * 0.5;
      pose.root.y = 34 + s * 3;
      pose.root.sx = 1.06 + s * 0.02;
      pose.root.sy = 0.88 - s * 0.03;
      pose.armL.rot = -42;
      pose.armL.x = 4;
      pose.armL.y = 14;
      pose.armR.rot = 42;
      pose.armR.x = -4;
      pose.armR.y = 14;
      pose.legL.rot = 36;
      pose.legL.x = -6;
      pose.legL.y = -8;
      pose.legR.rot = -36;
      pose.legR.x = 6;
      pose.legR.y = -8;
      pose.hat.y = 5;
      pose.hat.rot = 6;
      pose.glasses.y = 3;
      pose.glasses.rot = 5;
      pose.shadow.sx = 1.32;
      break;
    }

    case "drunk": {
      const sway = Math.sin(t * 2.2);
      pose.root.rot = sway * 10;
      pose.root.x = sway * 8;
      pose.armL.rot = -18 + (sway + 1) * 21;
      pose.armR.rot = 24 - (sway + 1) * 21;
      pose.hat.x = -3;
      pose.hat.y = 1;
      pose.hat.rot = -11;
      pose.glasses.y = 2;
      pose.glasses.rot = 9;
      pose.shadow.x = sway * 10;
      pose.shadow.sx = 1.05;
      break;
    }

    case "hyper": {
      const hover = (Math.sin(t * 7.5) + 1) * 0.5;
      const zip = Math.sin(t * 14);
      pose.body.y = -14 - hover * 10;
      pose.body.rot = zip * 3.5;
      pose.body.sx = 0.98 + hover * 0.04;
      pose.body.sy = 1.03 - hover * 0.03;
      pose.armL.rot = 26 + hover * 20;
      pose.armR.rot = -26 - hover * 20;
      pose.legL.rot = 10 + hover * 8;
      pose.legR.rot = -10 - hover * 8;
      pose.hat.y = -3 * hover;
      pose.shadow.sx = 0.78 - hover * 0.12;
      break;
    }
  }

  return pose;
}

/**
 * Evaluates a one-shot action animation at normalized progress `p` (0..1)
 * and blends cleanly with the base state pose.
 */
export function evaluateActionPose(
  action: ShellyActionAnimation,
  p: number,
): RigPose {
  const pose = neutralPose();

  switch (action) {
    case "get_burnt": {
      const shield = envelope(p, 0.05, 0.22, 0.78, 0.98);
      const wiggle = Math.sin(p * Math.PI * 6) * shield;
      pose.body.y = -4 * shield + Math.abs(wiggle) * 3;
      pose.body.rot = wiggle * 3.5;
      pose.body.sx = 1 + 0.03 * shield;
      pose.body.sy = 1 - 0.03 * shield;
      pose.armL.rot = 92 * shield;
      pose.armL.x = 10 * shield;
      pose.armL.y = -8 * shield;
      pose.armR.rot = -92 * shield;
      pose.armR.x = -10 * shield;
      pose.armR.y = -8 * shield;
      break;
    }

    case "become_sleepy": {
      const handUp = envelope(p, 0.06, 0.25, 0.72, 0.95);
      const stretch = envelope(p, 0.1, 0.38, 0.55, 0.85);
      pose.body.y = -6 * stretch + 4 * smoothstep(0.65, 1, p);
      pose.body.sx = 1 - 0.03 * stretch + 0.02 * smoothstep(0.65, 1, p);
      pose.body.sy = 1 + 0.05 * stretch - 0.03 * smoothstep(0.65, 1, p);
      pose.armL.rot = -16 * smoothstep(0.15, 0.9, p);
      pose.armL.y = 6 * smoothstep(0.15, 0.9, p);
      pose.armR.rot = 115 * handUp;
      pose.armR.sx = 1 + 0.35 * handUp;
      pose.armR.sy = 1 + 0.35 * handUp;
      pose.forearmR.rot = 38 * handUp;
      break;
    }

    case "drink_water": {
      const hold = envelope(p, 0.04, 0.22, 0.76, 0.96);
      const gulp = Math.sin(p * Math.PI * 4) * hold;
      pose.body.y = -4 * hold - gulp * 2;
      pose.body.rot = -3.5 * hold;
      pose.armR.rot = 84 * hold;
      pose.armR.sx = 1 + 0.22 * hold;
      pose.armR.sy = 1 + 0.22 * hold;
      pose.forearmR.rot = 22 * hold;
      break;
    }

    case "eat_food": {
      const hold = envelope(p, 0.04, 0.2, 0.82, 0.98);
      const bite = Math.sin(p * Math.PI * 6) * hold;
      const puff = smoothstep(0.3, 1, p);
      pose.body.y = 5 * puff + bite * 2.5;
      pose.body.sx = 1 + 0.26 * puff + bite * 0.04;
      pose.body.sy = 1 + 0.04 * puff - bite * 0.03;
      pose.armR.rot = 115 * hold;
      pose.armR.sx = 1 + 0.35 * hold;
      pose.armR.sy = 1 + 0.35 * hold;
      pose.forearmR.rot = (30 + bite * 10) * hold;
      pose.shadow.sx = 1 + 0.32 * puff;
      break;
    }

    case "get_dizzy": {
      const env = envelope(p, 0.02, 0.18, 0.78, 1);
      const sway = Math.sin(p * Math.PI * 4) * env;
      pose.root.rot = sway * 13;
      pose.root.x = sway * 10;
      pose.armL.rot = (35 + sway * 18) * env;
      pose.armR.rot = (-35 + sway * 18) * env;
      pose.shadow.x = sway * 11;
      break;
    }

    case "drink_potion": {
      const hold = envelope(p, 0.04, 0.22, 0.76, 0.96);
      const floatUp = envelope(p, 0.42, 0.62, 0.78, 0.98);
      pose.body.y = -4 * hold - 14 * floatUp;
      pose.body.rot = -4 * hold + Math.sin(p * Math.PI * 3) * 7 * floatUp;
      pose.body.sx = 1 + 0.04 * floatUp;
      pose.body.sy = 1 + 0.04 * floatUp;
      pose.armR.rot = 86 * hold;
      pose.armR.sx = 1 + 0.26 * hold;
      pose.armR.sy = 1 + 0.26 * hold;
      pose.forearmR.rot = 28 * hold;
      pose.shadow.sx = 1 - 0.24 * floatUp;
      pose.shadow.sy = 1 - 0.18 * floatUp;
      break;
    }

    case "burp": {
      const swell = envelope(p, 0.06, 0.32, 0.55, 0.92);
      const pop = envelope(p, 0.35, 0.52, 0.72, 0.95);
      pose.body.y = 4 * swell - 6 * pop;
      pose.body.sx = 1 + 0.18 * swell;
      pose.body.sy = 1 - 0.05 * swell + 0.06 * pop;
      pose.armL.rot = -18 * swell + 28 * pop;
      pose.armR.rot = 18 * swell - 28 * pop;
      pose.shadow.sx = 1 + 0.2 * swell;
      break;
    }

    case "energy_boost": {
      const boost = envelope(p, 0.04, 0.26, 0.82, 1);
      const flutter = Math.sin(p * Math.PI * 10) * boost;
      pose.body.y = -18 * boost + flutter * 3;
      pose.body.rot = flutter * 4;
      pose.armL.rot = 48 * boost + flutter * 14;
      pose.armR.rot = -48 * boost - flutter * 14;
      pose.shadow.sx = 1 - 0.28 * boost;
      break;
    }
  }

  return pose;
}
