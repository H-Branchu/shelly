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
 * shell's pose as it is. `puff` is how fat the suit is (0 to 1); `forearmL` bends
 * the left elbow, which the shell does not have.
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

/** Face in both hands, shoulders shaking. */
function crying(t: number): AstroPose {
  const pose = neutralPose();
  const sob = Math.sin(t * 10) * (0.55 + 0.45 * Math.sin(t * 1.3));
  pose.body.y = 8 + sob * 1.8;
  pose.body.rot = sob * 0.8;
  pose.hat.y = 8;
  pose.hat.rot = sob * 1.6;
  pose.armR.rot = -143 + sob * 2;
  pose.forearmR.rot = -80;
  pose.armL.rot = 143 - sob * 2;
  return { pose, puff: 0, forearmL: 80 };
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

export function astroStatePose(state: ShellyBaseState, t: number): AstroPose {
  if (state === "sad") return crying(t);
  if (state === "low_health") return { pose: wrecked(t), puff: 0, forearmL: 0 };

  const pose = evaluateStatePose(state, t);
  if (state === "fat") {
    // Stays round, and the shell's own squash is not needed on top.
    pose.body.sx = 1;
    pose.body.sy = 1;
    return { pose, puff: 0.6 + Math.sin(t * 2.5) * 0.05, forearmL: 0 };
  }
  if (state === "hyper") pose.root.y = -30 + Math.sin(t * 7.5) * 6;
  return { pose, puff: 0, forearmL: 0 };
}
