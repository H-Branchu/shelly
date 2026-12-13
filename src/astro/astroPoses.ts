import {
  clamp01,
  evaluateActionPose,
  evaluateStatePose,
  neutralPose,
  smoothstep,
  type RigPose,
} from "../shelly/poseEngine";
import type { ShellyActionAnimation, ShellyBaseState } from "../shelly/types";

/**
 * Poses drawn for the astronaut's own body. Anything not listed here uses the
 * engine's pose as it is. `puff` is how fat the suit is (0 to 1); `forearmL` bends
 * the left elbow, which the engine has no bone for.
 */
export type AstroPose = { pose: RigPose; puff: number; forearmL: number };

/** 0 up to 1 between `from` and `peak`, holds, back to 0 between `back` and `to`. */
function hold(p: number, from: number, peak: number, back: number, to: number) {
  return smoothstep(from, peak, p) * (1 - smoothstep(back, to, p));
}

/** Elbow stays by the side, forearm curls up to just under the helmet. */
function sip(p: number): RigPose {
  const pose = neutralPose();
  const lift = hold(p, 0.02, 0.26, 0.78, 0.98);
  const swallow = Math.sin(p * Math.PI * 8) * hold(p, 0.3, 0.36, 0.68, 0.76);
  pose.armR.rot = 10 * lift;
  pose.armR.y = -6 * lift;
  pose.forearmR.rot = 140 * lift;
  pose.hat.rot = 5 * lift + swallow * 1.5;
  pose.glasses.x = 3 * lift;
  pose.glasses.y = 3 * lift;
  pose.body.y = -2 * lift - swallow;
  return pose;
}

/** A jelly wobble that starts at `start` and dies away. */
function jiggle(p: number, start: number) {
  const d = p - start;
  return d > 0 ? Math.sin(d * 90) * Math.exp(-d * 14) : 0;
}

/** Three big gulps, a rounder belly each time, a wobble, then a proud pat. */
function feast(p: number): AstroPose {
  const pose = neutralPose();
  const back = 1 - smoothstep(0.88, 1, p);
  const size =
    (smoothstep(0.05, 0.14, p) * 0.3 + smoothstep(0.26, 0.35, p) * 0.3 + smoothstep(0.47, 0.56, p) * 0.4) * back;
  const wobble = (jiggle(p, 0.14) * 0.5 + jiggle(p, 0.35) * 0.7 + jiggle(p, 0.56)) * back;
  const pat = hold(p, 0.62, 0.68, 0.84, 0.9);

  pose.body.y = 6 * size + wobble * 5; // heavier, so he sinks a little
  pose.legL.rot = 9 * size;
  pose.legR.rot = -9 * size;
  pose.armL.rot = 12 * size + wobble * 10;
  pose.armR.rot = -12 * size - wobble * 10 + 18 * pat;
  pose.forearmR.rot = pat * (64 + Math.sin(p * 70) * 16);
  pose.hat.rot = -7 * size + wobble * 7;
  pose.shadow.sx = 1 + 0.3 * size;
  return { pose, puff: Math.max(0, size * 0.9 + wobble * 0.14), forearmL: 0 };
}

export function astroActionPose(action: ShellyActionAnimation, p: number): AstroPose {
  if (action === "drink_water" || action === "drink_potion") return { pose: sip(p), puff: 0, forearmL: 0 };
  if (action === "eat_food") return feast(p);
  return { pose: evaluateActionPose(action, clamp01(p)), puff: 0, forearmL: 0 };
}

/** Sniffling, then burying his face in both hands for a sob, then looking up again. */
function crying(t: number): AstroPose {
  const pose = neutralPose();
  const cover = hold((t % 7) / 7, 0.2, 0.3, 0.86, 0.96);
  // elbows fold first, so the hands come up past the chest instead of swinging out wide
  const tuck = Math.sin(Math.PI * cover) * 95;
  const sob = Math.sin(t * 9) * (0.25 + 0.75 * cover);
  pose.body.y = 6 + 2 * cover + sob * 1.6;
  pose.body.rot = sob * 0.6;
  pose.hat.y = 8 * cover;
  pose.hat.rot = sob * 1.5;
  pose.armR.rot = -8 - 135 * cover - sob * 2;
  pose.forearmR.rot = -80 * cover - tuck;
  pose.armL.rot = 8 + 135 * cover + sob * 2;
  pose.armL.y = 3 * (1 - cover);
  pose.armR.y = 3 * (1 - cover);
  return { pose, puff: 0, forearmL: 80 * cover + tuck };
}

/** Parched: thinner, drooping, and reaching for the water he is imagining. */
function parched(t: number): AstroPose {
  const pose = neutralPose();
  const sway = Math.sin(t * 1.1);
  const pant = Math.sin(t * 5);
  const reach = hold((t % 6) / 6, 0.5, 0.6, 0.74, 0.86);
  pose.root.rot = sway * 2.5;
  pose.body.y = 12 + pant * 1.2;
  pose.body.rot = 3;
  pose.hat.rot = 12 - 14 * reach + sway * 2;
  pose.hat.y = 6 - 5 * reach;
  pose.armL.rot = -6;
  pose.armL.y = 7;
  pose.armR.rot = 6 - 128 * reach;
  pose.armR.y = 7 * (1 - reach);
  pose.forearmR.rot = -16 * reach + Math.sin(t * 9) * 5 * reach;
  pose.legL.rot = 5;
  pose.legR.rot = -5;
  return { pose, puff: -0.34, forearmL: 0 };
}

/** Can barely stay upright: big sways, crossing feet, a hiccup that lifts him off the floor. */
function tipsy(t: number): AstroPose {
  const pose = neutralPose();
  const sway = Math.sin(t * 1.9);
  const hic = hold((t % 2.6) / 2.6, 0, 0.04, 0.08, 0.18);
  pose.root.rot = sway * 13;
  pose.root.x = sway * 14;
  pose.root.y = -8 * hic;
  pose.body.rot = -sway * 4;
  pose.hat.rot = -10 - sway * 9 + hic * 8;
  pose.hat.x = -3;
  pose.armL.rot = -20 + (sway + 1) * 26;
  pose.armR.rot = 26 - (sway + 1) * 26;
  pose.legL.rot = -sway * 9;
  pose.legR.rot = -sway * 9;
  pose.legL.x = Math.max(0, sway) * 9;
  pose.legR.x = Math.min(0, sway) * 9;
  pose.shadow.x = sway * 14;
  pose.shadow.sx = 1.05;
  return { pose, puff: 0, forearmL: 0 };
}

/** Barely standing: hunched, head hanging, a stumble now and then. Same shape, no squash. */
function wrecked(t: number): RigPose {
  const pose = neutralPose();
  const heave = Math.sin(t * 2.6);
  const stumble = hold((t % 4) / 4, 0.55, 0.62, 0.68, 0.82);
  pose.root.rot = -3 - 7 * stumble;
  pose.root.x = -8 * stumble;
  pose.body.y = 11 + heave * 2.5 + 4 * stumble;
  pose.body.rot = 5;
  pose.hat.rot = 13 + heave * 2;
  pose.hat.y = 6;
  pose.armL.rot = -13 + heave * 3 + 22 * stumble;
  pose.armR.rot = -8 - heave * 3 - 18 * stumble;
  pose.armL.y = 4;
  pose.armR.y = 4;
  pose.legL.rot = 4;
  pose.legR.rot = -3;
  return pose;
}

/** How long the helmet comes off for, in seconds. */
export const UNMASK_SECONDS = 7;

/**
 * The helmet comes off: both hands grab it, lift it, throw it off stage,
 * and later it drops back on from above. Laid over whatever pose he was in.
 * Returns whether the face under the helmet is showing.
 */
export function unmask(pose: RigPose, t: number): boolean {
  const grab = hold(t, 0, 0.55, 1.35, 2);
  const lift = smoothstep(0.6, 1.15, t);
  const toss = smoothstep(1.2, 1.8, t);
  const fall = smoothstep(5.4, 6.2, t);
  const bounce = t > 6.2 ? Math.sin((t - 6.2) * 18) * Math.exp(-(t - 6.2) * 7) * 6 : 0;

  // Hands up on both sides of the helmet, swung out round the shoulders.
  pose.armL.rot = pose.armL.rot * (1 - grab) + 151 * grab;
  pose.armR.rot = pose.armR.rot * (1 - grab) - 151 * grab;
  pose.forearmR.rot *= 1 - grab;
  pose.armL.y += -20 * lift * grab;
  pose.armR.y += -20 * lift * grab;

  // Where the middle of the helmet goes: up, flung off to the top right, then
  // dropped back on from straight above (the jump between is out of frame).
  const away = fall > 0 ? 0 : toss;
  const cx = 190 * away;
  const cy = fall > 0 ? -460 * (1 - fall) + bounce : -22 * lift - 440 * toss * toss;
  // The helmet's bone turns round the neck; spin it round its own middle instead.
  const spin = 360 * (fall > 0 ? 1 - fall : toss);
  const rad = (spin * Math.PI) / 180;
  pose.hat.x = cx - 58 * Math.sin(rad);
  pose.hat.y = cy - 58 + 58 * Math.cos(rad);
  pose.hat.rot = spin;
  return lift > 0.5 && fall < 0.97;
}

export function astroStatePose(state: ShellyBaseState, t: number): AstroPose {
  if (state === "sad") return crying(t);
  if (state === "dry") return parched(t);
  if (state === "drunk") return tipsy(t);
  if (state === "low_health") return { pose: wrecked(t), puff: 0, forearmL: 0 };

  const pose = evaluateStatePose(state, t);
  if (state === "fat") {
    // Stays round, and the engine's own squash is not needed on top.
    pose.body.sx = 1;
    pose.body.sy = 1;
    return { pose, puff: 0.6 + Math.sin(t * 2.5) * 0.05, forearmL: 0 };
  }
  if (state === "hyper") pose.root.y = -30 + Math.sin(t * 7.5) * 6;
  return { pose, puff: 0, forearmL: 0 };
}
