import type { GodOverride, GodPins, GodPurchaseKind, GodUser } from "../api";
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

// One click to put Shelly in a state. Values follow src/shelly/avatarEngine.ts.
export const SCENARIOS: { id: string; label: StringKey; hint: StringKey; pins: GodOverride }[] = [
  {
    id: "thriving",
    label: "godScThriving",
    hint: "godScThrivingHint",
    pins: {
      uv_index: 3,
      uv_exposure_minutes: 0,
      in_shade: true,
      water_purchases: 3,
      minutes_since_last_water: 10,
      food_recent: 0,
      crew_split_minutes: 0,
    },
  },
  {
    id: "sunburnt",
    label: "godScSunburnt",
    hint: "godScSunburntHint",
    pins: { uv_index: 9, uv_exposure_minutes: 60, in_shade: false },
  },
  {
    id: "dehydrated",
    label: "godScDehydrated",
    hint: "godScDehydratedHint",
    pins: { water_purchases: 0, minutes_since_last_water: 120 },
  },
  { id: "crew", label: "godScCrew", hint: "godScCrewHint", pins: { crew_split_minutes: 45 } },
  { id: "stuffed", label: "godScStuffed", hint: "godScStuffedHint", pins: { food_recent: 3 } },
];

/** One alcoholic drink is about this many units; the server uses the same number. */
export const UNITS_PER_DRINK = 1.4;
