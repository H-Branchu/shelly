/**
 * Data behind the share cards. Every field is nullable on purpose: the real
 * stats (steps, wristband purchases, crew health...) are not wired in yet, and
 * a missing value must render as an honest "no data yet" card, never a fake 0.
 */

export type Mood = "happy" | "sunburnt" | "thirsty" | "tired" | "lonely";

/** What Shelly (the crew's shared mascot) looks like right now. */
export type MascotStatus = {
  crewName: string | null;
  mood: Mood | null;
  /** 0-100. Shelly cannot die, but should stay above the threshold. */
  health: number | null;
  members: number | null;
};

/** Personal numbers for the Beach Please Wrapped slideshow. */
export type PersonalStats = {
  steps: number | null;
  waterBought: number | null;
  hoursAwake: number | null;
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

/** Stats we have today: nothing. Replace with real sources as they land. */
export const EMPTY_WRAPPED_STATS: WrappedStats = {
  displayName: null,
  personal: { steps: null, waterBought: null, hoursAwake: null },
  mascot: { lowestHealth: null, sunburns: null, daysAlive: null },
};

export const EMPTY_MASCOT_STATUS: MascotStatus = {
  crewName: null,
  mood: null,
  health: null,
  members: null,
};
