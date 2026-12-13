import { useEffect, useRef } from "react";
import { BONE_KEYS, boneToSvgTransform, dampBone, lerp, neutralPose, type RigPose } from "../shelly/poseEngine";
import { SHELLY_ACTIONS, type ShellyActionAnimation, type ShellyBaseState } from "../shelly/types";
import { astroActionPose, astroStatePose, UNMASK_SECONDS, unmask } from "./astroPoses";

/**
 * The astronaut is moved by the shared pose engine (poseEngine.ts); only the
 * joints are in different places. "hat" drives the helmet, "glasses" the visor.
 */
const PIVOTS: Record<keyof RigPose, [number, number]> = {
  root: [160, 305],
  body: [160, 232],
  armL: [116, 172],
  armR: [204, 172],
  forearmR: [222, 208],
  legL: [140, 232],
  legR: [180, 232],
  hat: [160, 152],
  glasses: [160, 96],
  shadow: [160, 321],
};

export const HAND: [number, number] = [230, 244];

export function useAstroMotion(state: ShellyBaseState, action: ShellyActionAnimation | null) {
  const bones = useRef<Partial<Record<keyof RigPose, SVGGElement | null>>>({});
  const prop = useRef<SVGGElement | null>(null);
  const torso = useRef<SVGGElement | null>(null);
  const belly = useRef<SVGGElement | null>(null);
  const foreL = useRef<SVGGElement | null>(null);
  const face = useRef<SVGGElement | null>(null);
  const unmaskStart = useRef<number | null>(null);
  const foreLRot = useRef(0);
  const puff = useRef(0);
  const current = useRef<RigPose>(neutralPose());
  const stateRef = useRef(state);
  const actionRef = useRef(action);
  const actionStart = useRef(0);
  stateRef.current = state;

  useEffect(() => {
    actionRef.current = action;
    if (action) actionStart.current = performance.now();
  }, [action]);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const began = last;
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const doing = actionRef.current;
      let next;
      if (doing) {
        const duration = SHELLY_ACTIONS.find((a) => a.id === doing)?.durationMs ?? 1800;
        next = astroActionPose(doing, (now - actionStart.current) / duration);
      } else {
        next = astroStatePose(stateRef.current, (now - began) / 1000);
      }
      const target = next.pose;
      const since = unmaskStart.current === null ? Infinity : (now - unmaskStart.current) / 1000;
      const unmasking = since < UNMASK_SECONDS;
      const showFace = unmasking && unmask(target, since);
      if (!unmasking) unmaskStart.current = null;
      face.current?.setAttribute("display", showFace ? "inline" : "none");
      const alpha = 1 - Math.exp(-(doing ? 14 : 9.5) * dt);
      const pose = current.current;
      puff.current = lerp(puff.current, next.puff, alpha);
      const p = puff.current;
      foreLRot.current = lerp(foreLRot.current, next.forearmL, alpha);
      foreL.current?.setAttribute("transform", `rotate(${foreLRot.current.toFixed(2)} 98 208)`);
      for (const key of BONE_KEYS) {
        // The thrown helmet follows its path exactly; damping would make it drift.
        if (unmasking && key === "hat") Object.assign(pose.hat, target.hat);
        else dampBone(pose[key], target[key], alpha);
        // A rounder belly pushes the arms, legs and helmet out of its way.
        const bone = { ...pose[key] };
        if (key === "armL") bone.x -= 25 * p;
        if (key === "armR") bone.x += 25 * p;
        if (key === "legL") bone.x -= 7 * p;
        if (key === "legR") bone.x += 7 * p;
        bones.current[key]?.setAttribute("transform", boneToSvgTransform(bone, PIVOTS[key]));
      }
      torso.current?.setAttribute(
        "transform",
        boneToSvgTransform({ x: 0, y: 0, rot: 0, sx: 1 + 0.62 * p, sy: 1 + 0.26 * Math.max(0, p) }, [160, 166]),
      );
      belly.current?.setAttribute("opacity", Math.max(0, Math.min(1, p * 2.5)).toFixed(2));
      // Whatever is in the hand stays upright while the arm swings.
      prop.current?.setAttribute(
        "transform",
        `rotate(${(-(pose.armR.rot + pose.forearmR.rot) - pose.forearmR.rot * 0.09).toFixed(2)} ${HAND[0]} ${HAND[1]})`,
      );
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const bone = (key: keyof RigPose) => (el: SVGGElement | null) => {
    bones.current[key] = el;
  };
  /** Take the helmet off, unless it is already off. */
  const takeOffHelmet = () => {
    if (unmaskStart.current === null) unmaskStart.current = performance.now();
  };
  return { bone, prop, torso, belly, foreL, face, takeOffHelmet };
}
