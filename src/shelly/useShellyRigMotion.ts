import { useEffect, useRef } from "react";
import {
  BONE_KEYS,
  BONE_PIVOTS,
  boneToSvgTransform,
  clamp01,
  dampBone,
  evaluateActionPose,
  evaluateStatePose,
  neutralPose,
  type RigPose,
} from "./poseEngine";
import {
  SHELLY_ACTIONS,
  type ShellyActionAnimation,
  type ShellyBaseState,
} from "./types";

export type RigBoneRefs = Record<keyof RigPose, SVGGElement | null>;

/**
 * Reusable 60fps pose-blending engine for Shelly's SVG rig.
 * Continuously damps every bone toward the active state or action pose,
 * eliminating snaps and pops during state/action transitions.
 */
export function useShellyRigMotion(
  state: ShellyBaseState,
  action: ShellyActionAnimation | null,
  paused = false,
) {
  const boneRefs = useRef<RigBoneRefs>({
    root: null,
    body: null,
    armL: null,
    armR: null,
    forearmR: null,
    legL: null,
    legR: null,
    hat: null,
    glasses: null,
    shadow: null,
  });

  const currentPoseRef = useRef<RigPose>(neutralPose());
  const stateRef = useRef(state);
  const actionRef = useRef(action);
  const pausedRef = useRef(paused);
  const actionStartRef = useRef<number>(0);
  const actionDurationRef = useRef<number>(1800);

  stateRef.current = state;
  pausedRef.current = paused;

  useEffect(() => {
    actionRef.current = action;
    if (action) {
      actionStartRef.current = performance.now();
      const meta = SHELLY_ACTIONS.find((a) => a.id === action);
      actionDurationRef.current = meta ? meta.durationMs : 1800;
    }
  }, [action]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const elapsedSec = (now - startTime) / 1000;

      const activeAction = actionRef.current;
      let target: RigPose;

      if (activeAction) {
        const progress = clamp01(
          (now - actionStartRef.current) / actionDurationRef.current,
        );
        target = evaluateActionPose(activeAction, progress);
      } else {
        target = evaluateStatePose(stateRef.current, elapsedSec);
      }

      // Exponential smoothing: responsive during actions, silky morph between states
      const speed = activeAction ? 14 : 9.5;
      const alpha = 1 - Math.exp(-speed * dt);

      const cur = currentPoseRef.current;
      if (pausedRef.current) {
        // Release inline SVG transform on root so CSS death choreography has full control
        const rootEl = boneRefs.current.root;
        if (rootEl) rootEl.removeAttribute("transform");
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      for (const key of BONE_KEYS) {
        dampBone(cur[key], target[key], alpha);
        const el = boneRefs.current[key];
        if (el) {
          el.setAttribute("transform", boneToSvgTransform(cur[key], BONE_PIVOTS[key]));
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const bindBone = (key: keyof RigPose) => (el: SVGGElement | null) => {
    boneRefs.current[key] = el;
  };

  return { bindBone };
}
