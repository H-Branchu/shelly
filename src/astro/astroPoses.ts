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
 * shell's pose as it is. `puff` is how inflated the suit is (0 to 1).
 */
export type AstroPose = { pose: RigPose; puff: number };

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

export function astroActionPose(action: ShellyActionAnimation, p: number): AstroPose {
  if (action === "drink_water" || action === "drink_potion") return { pose: sip(p), puff: 0 };

  if (action === "eat_food") {
    // Blows up like a balloon, wobbles, then lets the air out.
    const full = hold(p, 0.04, 0.3, 0.72, 0.96);
    const boing = Math.sin(p * Math.PI * 11) * 0.16 * hold(p, 0.2, 0.34, 0.5, 0.72);
    const puff = Math.max(0, full + boing);
    const pose = neutralPose();
    pose.root.y = -16 * full;
    pose.root.rot = Math.sin(p * Math.PI * 5) * 5 * full;
    pose.armL.rot = 48 * full + boing * 40;
    pose.armR.rot = -48 * full - boing * 40;
    pose.legL.rot = 14 * full;
    pose.legR.rot = -14 * full;
    pose.hat.rot = -boing * 30;
    pose.shadow.sx = 1 + 0.25 * full;
    return { pose, puff };
  }

  return { pose: evaluateActionPose(action, clamp01(p)), puff: 0 };
}

/** Left alone: looks around for the crew, waves, gives up. Loops every 7 s. */
function lonely(t: number): RigPose {
  const pose = neutralPose();
  const c = (t % 7) / 7;
  const left = hold(c, 0.02, 0.1, 0.26, 0.34);
  const right = hold(c, 0.3, 0.38, 0.52, 0.6);
  const wave = hold(c, 0.6, 0.68, 0.82, 0.9);
  const sigh = Math.sin(t * 1.8) * 1.5;

  pose.body.y = 6 + sigh - 5 * wave;
  pose.hat.y = 7 - 7 * Math.max(left, right, wave);
  pose.hat.rot = 9 * (1 - Math.max(left, right, wave)) - 9 * left + 9 * right;
  pose.glasses.x = -9 * left + 9 * right;
  pose.glasses.y = 7 - 7 * Math.max(left, right, wave);
  pose.armL.rot = -9;
  pose.armL.y = 5;
  pose.armR.rot = 9 - 109 * wave;
  pose.armR.y = 5 * (1 - wave);
  pose.forearmR.rot = wave * (-30 + Math.sin(t * 11) * 24);
  return pose;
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
  if (state === "sad") return { pose: lonely(t), puff: 0 };
  if (state === "low_health") return { pose: wrecked(t), puff: 0 };

  const pose = evaluateStatePose(state, t);
  if (state === "fat") {
    // Stays round, and the shell's own squash is not needed on top.
    pose.body.sx = 1;
    pose.body.sy = 1;
    return { pose, puff: 0.55 + Math.sin(t * 2.5) * 0.05 };
  }
  if (state === "hyper") pose.root.y = -30 + Math.sin(t * 7.5) * 6;
  return { pose, puff: 0 };
}
