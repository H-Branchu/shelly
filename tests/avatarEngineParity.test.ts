import { describe, expect, test } from "bun:test";
import cases from "./fixtures/avatar-cases.json";
import { evaluateAvatarState, type FestivalVitalsInput } from "../src/shelly/avatarEngine";

/**
 * The crew's Shelly is worked out on the server (backend avatar_engine.py) and,
 * offline, on the phone. Both read the same fixture: if this file changes, the
 * Python engine must match it too (backend/tests/test_avatar_engine.py).
 */
describe("avatar engine matches the shared cases", () => {
  for (const c of cases) {
    test(c.name, () => {
      expect(evaluateAvatarState(c.input as FestivalVitalsInput)).toEqual(
        c.expected as ReturnType<typeof evaluateAvatarState>,
      );
    });
  }
});
