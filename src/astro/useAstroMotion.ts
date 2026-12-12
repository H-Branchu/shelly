import { useEffect, useRef } from "react";
import {
  BONE_KEYS,
  boneToSvgTransform,
  clamp01,
  dampBone,
  evaluateActionPose,
  evaluateStatePose,
  neutralPose,
  type RigPose,
} from "../shelly/poseEngine";
import { SHELLY_ACTIONS, type ShellyActionAnimation, type ShellyBaseState } from "../shelly/types";

/**
 * The astronaut moves with the same poses as the shell (poseEngine.ts); only the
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

/** The visor sits higher than the shell's mouth, so hands have further to travel. */
const REACH: Partial<Record<ShellyActionAnimation, [arm: number, forearm: number]>> = {
  drink_water: [1.7, 1.6],
  eat_food: [1.22, 1.1],
  drink_potion: [1.65, 1.2],
  become_sleepy: [1.2, 1],
};

export const HAND: [number, number] = [230, 244];

export function useAstroMotion(state: ShellyBaseState, action: ShellyActionAnimation | null) {
  const bones = useRef<Partial<Record<keyof RigPose, SVGGElement | null>>>({});
  const prop = useRef<SVGGElement | null>(null);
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
      let target: RigPose;
      if (doing) {
        const duration = SHELLY_ACTIONS.find((a) => a.id === doing)?.durationMs ?? 1800;
        target = evaluateActionPose(doing, clamp01((now - actionStart.current) / duration));
        const [arm, forearm] = REACH[doing] ?? [1, 1];
        target.armR.rot *= arm;
        target.forearmR.rot *= forearm;
        target.armR.sx = 1 + (target.armR.sx - 1) * 0.4;
        target.armR.sy = 1 + (target.armR.sy - 1) * 0.4;
      } else {
        target = evaluateStatePose(stateRef.current, (now - began) / 1000);
      }
      const alpha = 1 - Math.exp(-(doing ? 14 : 9.5) * dt);
      const pose = current.current;
      for (const key of BONE_KEYS) {
        dampBone(pose[key], target[key], alpha);
        bones.current[key]?.setAttribute("transform", boneToSvgTransform(pose[key], PIVOTS[key]));
      }
      // Whatever is in the hand stays upright while the arm swings.
      prop.current?.setAttribute(
        "transform",
        `rotate(${(-(pose.armR.rot + pose.forearmR.rot)).toFixed(2)} ${HAND[0]} ${HAND[1]})`,
      );
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const bone = (key: keyof RigPose) => (el: SVGGElement | null) => {
    bones.current[key] = el;
  };
  return { bone, prop };
}
