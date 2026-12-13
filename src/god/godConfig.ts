import type { GodOverride, GodPins, GodPurchaseKind, GodUser } from "../api";
import type { ShellyBaseState } from "../shelly/types";
import type { StringKey } from "../auth/i18n";

export const BUY: { kind: GodPurchaseKind; label: StringKey }[] = [
  { kind: "water", label: "godWater" },
  { kind: "food", label: "godFood" },
  { kind: "energy", label: "godEnergy" },
  { kind: "alcohol", label: "godAlcohol" },
];

export type NumField = { key: keyof GodPins & keyof GodUser; label: StringKey; step?: number };

/** The realtime stats shown for everyone and editable for the selection. */
export const STAT_FIELDS: NumField[] = [
  { key: "steps", label: "godColSteps" },
  { key: "sleep_hours", label: "godColSleep", step: 0.5 },
  { key: "water_ml", label: "godColWater" },
  { key: "energy_drinks", label: "godColEnergy" },
  { key: "alcoholic_drinks", label: "godColDrinks" },
  { key: "food_items", label: "godColFood" },
];

export type VitalField = { key: keyof GodOverride; label: StringKey; step?: number; bool?: boolean };

/** What Shelly itself reacts to (see src/shelly/avatarEngine.ts). */
export const VITAL_FIELDS: VitalField[] = [
  { key: "uv_index", label: "godFieldUv", step: 0.5 },
  { key: "uv_exposure_minutes", label: "godFieldSun" },
  { key: "in_shade", label: "godFieldShade", bool: true },
  { key: "water_purchases", label: "godFieldWaters" },
  { key: "minutes_since_last_water", label: "godFieldSinceWater" },
  { key: "food_recent", label: "godFieldFood" },
  { key: "crew_split_minutes", label: "godFieldCrewApart" },
];

export const SHIFTS = [
  { label: "-1h", ms: -3_600_000 },
  { label: "+1h", ms: 3_600_000 },
  { label: "+6h", ms: 6 * 3_600_000 },
  { label: "+12h", ms: 12 * 3_600_000 },
];

/** What a clean, happy Shelly looks like. Every preset starts from this, so no state leaks into the next. */
export const BASE_PINS = {
  uv_index: 3,
  uv_exposure_minutes: 0,
  in_shade: true,
  water_purchases: 3,
  minutes_since_last_water: 10,
  food_recent: 0,
  crew_split_minutes: 0,
  sleep_hours: 8,
} satisfies GodOverride;

export type Preset = {
  id: string;
  label: StringKey;
  hint: StringKey;
  /** The astronaut state it must produce (checked in tests against the real engine). */
  shows: ShellyBaseState;
  /** Changes on top of BASE_PINS. */
  pins?: GodOverride;
  /** Drinks, bought this many minutes ago on the festival clock. */
  drinks?: { kind: "energy" | "alcohol"; minutesAgo: number }[];
  /** Where to put the selection: one place, or several to scatter them across. */
  places?: string[];
};

export const PRESETS: Preset[] = [
  { id: "thriving", label: "godPrThriving", hint: "godPrThrivingHint", shows: "idle", places: ["stage-stage-01"] },
  {
    id: "hyper",
    label: "godPrHyper",
    hint: "godPrHyperHint",
    shows: "hyper",
    drinks: [{ kind: "energy", minutesAgo: 5 }],
    places: ["stage-stage-01"],
  },
  {
    id: "crash",
    label: "godPrCrash",
    hint: "godPrCrashHint",
    shows: "sleepy",
    drinks: [{ kind: "energy", minutesAgo: 70 }],
  },
  {
    id: "buzzed",
    label: "godPrBuzzed",
    hint: "godPrBuzzedHint",
    shows: "drunk",
    drinks: [{ kind: "alcohol", minutesAgo: 5 }],
    places: ["stage-stage-06"],
  },
  {
    id: "toodrunk",
    label: "godPrTooDrunk",
    hint: "godPrTooDrunkHint",
    shows: "drunk",
    drinks: [
      { kind: "alcohol", minutesAgo: 25 },
      { kind: "alcohol", minutesAgo: 15 },
      { kind: "alcohol", minutesAgo: 4 },
    ],
  },
  {
    id: "hangover",
    label: "godPrHangover",
    hint: "godPrHangoverHint",
    shows: "sleepy",
    drinks: [{ kind: "alcohol", minutesAgo: 70 }],
  },
  {
    id: "sunburnt",
    label: "godPrSunburnt",
    hint: "godPrSunburntHint",
    shows: "sunburnt",
    pins: { uv_index: 9, uv_exposure_minutes: 60, in_shade: false },
  },
  {
    id: "dry",
    label: "godPrDry",
    hint: "godPrDryHint",
    shows: "dry",
    pins: { water_purchases: 0, minutes_since_last_water: 120 },
    places: ["water-main"],
  },
  { id: "sleepy", label: "godPrSleepy", hint: "godPrSleepyHint", shows: "sleepy", pins: { sleep_hours: 2 } },
  { id: "stuffed", label: "godPrStuffed", hint: "godPrStuffedHint", shows: "fat", pins: { food_recent: 3 } },
  {
    id: "split",
    label: "godPrSplit",
    hint: "godPrSplitHint",
    shows: "sad",
    pins: { crew_split_minutes: 45 },
    places: ["stage-stage-01", "medical-north"],
  },
  {
    id: "rough",
    label: "godPrRough",
    hint: "godPrRoughHint",
    shows: "low_health",
    pins: {
      uv_index: 9,
      uv_exposure_minutes: 60,
      in_shade: false,
      water_purchases: 0,
      minutes_since_last_water: 120,
      crew_split_minutes: 45,
      sleep_hours: 2,
    },
    places: ["medical-central", "medical-beach"],
  },
];

/** The pins a preset sets: a clean Shelly plus whatever makes it special. */
export function presetPins(p: Preset): GodOverride {
  return { ...BASE_PINS, ...p.pins };
}

/** One alcoholic drink is about this many units; the server uses the same number. */
export const UNITS_PER_DRINK = 1.4;
