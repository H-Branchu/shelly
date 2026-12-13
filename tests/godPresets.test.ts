import { describe, expect, test } from "bun:test";
import { evaluateAvatarState } from "../src/shelly/avatarEngine";
import { presetPins, PRESETS } from "../src/god/godConfig";
import { PLACES } from "../src/god/placement";
import { SHELLY_STATES } from "../src/shelly/types";

const NOW = Date.parse("2027-07-08T18:00:00Z");

/** A phone fed with a preset's pins and drinks, the way the app does it. */
function stateOf(id: string) {
  const preset = PRESETS.find((p) => p.id === id)!;
  const pins = presetPins(preset);
  const at = (k: "energy" | "alcohol") =>
    (preset.drinks ?? []).filter((d) => d.kind === k).map((d) => NOW - d.minutesAgo * 60_000);
  const alcohol = at("alcohol").sort((a, b) => a - b);
  return evaluateAvatarState({
    uvIndex: pins.uv_index as number,
    uvExposureMinutes: pins.uv_exposure_minutes as number,
    inShade: pins.in_shade as boolean,
    waterPurchases: pins.water_purchases as number,
    minutesSinceLastWater: pins.minutes_since_last_water as number,
    foodPurchasesRecent: pins.food_recent as number,
    crewSplitMinutes: pins.crew_split_minutes as number,
    sleepHours: pins.sleep_hours as number,
    energyDrinkAtMs: at("energy").at(-1) ?? null,
    alcoholDrinkAtMs: alcohol.at(-1) ?? null,
    alcoholDrinksRecent: alcohol.length,
    nowMs: NOW,
  });
}

describe("god presets", () => {
  for (const preset of PRESETS) {
    test(`${preset.id} really shows the ${preset.shows} astronaut`, () => {
      expect(stateOf(preset.id).baseState).toBe(preset.shows);
    });
  }

  test("together they cover every astronaut state", () => {
    const shown = new Set(PRESETS.map((p) => p.shows));
    for (const s of SHELLY_STATES) expect(shown.has(s.id)).toBe(true);
  });

  test("ids are unique and every place exists", () => {
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
    for (const p of PRESETS) for (const place of p.places ?? []) {
      expect(PLACES.some((x) => x.id === place)).toBe(true);
    }
  });
});
