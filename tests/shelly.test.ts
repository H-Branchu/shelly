import { describe, expect, test } from "bun:test";
import {
  BONE_KEYS,
  BONE_PIVOTS,
  boneToSvgTransform,
  clamp01,
  evaluateActionPose,
  evaluateStatePose,
  neutralBone,
  neutralPose,
  smoothstep,
  type RigPose,
} from "../src/shelly/poseEngine";
import {
  GLASSES_OPTIONS,
  HAT_OPTIONS,
  PANTS_OPTIONS,
  SHELL_SKINS,
  SHELLY_ACTIONS,
  SHELLY_DEATHS,
  SHELLY_STATES,
  SHIRT_OPTIONS,
  type ShellyBaseState,
} from "../src/shelly/types";

const STATES = SHELLY_STATES.map((s) => s.id);
const ACTIONS = SHELLY_ACTIONS.map((a) => a.id);

function bones(pose: RigPose) {
  return BONE_KEYS.map((key) => pose[key]);
}

function expectFinitePose(pose: RigPose) {
  for (const bone of bones(pose)) {
    for (const value of [bone.x, bone.y, bone.rot, bone.sx, bone.sy]) {
      expect(Number.isFinite(value)).toBe(true);
    }
  }
}

describe("shelly catalogue", () => {
  test("ships 6 shell skins, 8 states, 6 actions and 4 death animations", () => {
    expect(SHELL_SKINS).toHaveLength(6);
    expect(SHELLY_STATES).toHaveLength(8);
    expect(SHELLY_ACTIONS).toHaveLength(6);
    expect(SHELLY_DEATHS).toHaveLength(4);
  });

  test("offers 24 wardrobe items (6 per slot, plus 'none')", () => {
    for (const options of [HAT_OPTIONS, GLASSES_OPTIONS, SHIRT_OPTIONS, PANTS_OPTIONS]) {
      expect(options).toHaveLength(7);
      expect(options.filter((o) => o.id !== "none")).toHaveLength(6);
    }
  });

  test("every action points at a real next state and has a positive duration", () => {
    const ids = new Set<ShellyBaseState>(STATES);
    for (const action of SHELLY_ACTIONS) {
      expect(action.durationMs).toBeGreaterThan(0);
      if (action.nextState) expect(ids.has(action.nextState)).toBe(true);
    }
  });
});

describe("pose engine", () => {
  test("has a pivot for every bone and unique ids", () => {
    for (const key of BONE_KEYS) {
      expect(BONE_PIVOTS[key]).toHaveLength(2);
    }
    expect(BONE_KEYS).toHaveLength(10);
    expect(neutralPose().root).toEqual(neutralBone());
  });

  test("produces finite poses for all 8 states over time", () => {
    for (const state of STATES) {
      for (let t = 0; t <= 10; t += 0.05) {
        expectFinitePose(evaluateStatePose(state, t));
      }
    }
  });

  test("produces finite poses for all 6 actions over their progress", () => {
    for (const action of ACTIONS) {
      for (let p = 0; p <= 1; p += 0.01) {
        expectFinitePose(evaluateActionPose(action, p));
      }
    }
  });

  test("all one-shot actions start from the neutral pose", () => {
    for (const action of ACTIONS) {
      const pose = evaluateActionPose(action, 0);
      for (const key of BONE_KEYS) {
        expect(Math.abs(pose[key].x)).toBeLessThan(1e-9);
        expect(Math.abs(pose[key].y)).toBeLessThan(1e-9);
        expect(Math.abs(pose[key].rot)).toBeLessThan(1e-9);
        expect(Math.abs(pose[key].sx - 1)).toBeLessThan(1e-9);
        expect(Math.abs(pose[key].sy - 1)).toBeLessThan(1e-9);
      }
    }
  });

  test("clamps and smoothsteps at the edges", () => {
    expect(clamp01(-1)).toBe(0);
    expect(clamp01(0.5)).toBe(0.5);
    expect(clamp01(2)).toBe(1);
    expect(smoothstep(0, 1, 0)).toBe(0);
    expect(smoothstep(0, 1, 1)).toBe(1);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
  });

  test("serialises bone transforms without NaN", () => {
    const transform = boneToSvgTransform(neutralBone(), BONE_PIVOTS.root);
    expect(transform).toContain("translate(160.00 256.00)");
    expect(transform).not.toContain("NaN");
  });
});
