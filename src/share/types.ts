import type { ShellyBaseState } from "../shelly/types";

/**
 * Data behind the share cards. Every field is nullable on purpose: a missing
 * value must render as an honest "no data yet" card, never a fake 0. Personal
 * numbers come from the realtime stats sync (see wrappedStats.ts), Shelly's
 * status from the avatar engine.
 */

export type Mood = "happy" | "sunburnt" | "thirsty" | "tired" | "lonely";

/** What Shelly (the crew's shared mascot) looks like right now. */
export type MascotStatus = {
  crewName: string | null;
  /** The avatar engine's pose, drawn on the story as the real Shelly rig. */
  shellyState: ShellyBaseState;
  mood: Mood | null;
  /** 0-100. Shelly cannot die, but should stay above the threshold. */
  health: number | null;
  members: number | null;
};

/** Personal numbers for the Beach Please Wrapped slideshow. */
export type PersonalStats = {
  steps: number | null;
  /** Water synced to the stats table, in millilitres. */
  waterMl: number | null;
  sleepHours: number | null;
};

/** The crew mascot's festival in numbers. */
export type MascotStats = {
  lowestHealth: number | null;
  sunburns: number | null;
  daysAlive: number | null;
};

export type WrappedStats = {
  displayName: string | null;
  personal: PersonalStats;
  mascot: MascotStats;
};

/** Nothing synced yet. */
export const EMPTY_WRAPPED_STATS: WrappedStats = {
  displayName: null,
  personal: { steps: null, waterMl: null, sleepHours: null },
  mascot: { lowestHealth: null, sunburns: null, daysAlive: null },
};

export const EMPTY_MASCOT_STATUS: MascotStatus = {
  crewName: null,
  shellyState: "idle",
  mood: null,
  health: null,
  members: null,
};
