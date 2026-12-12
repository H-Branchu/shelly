import type { StringKey } from "../auth/i18n";
import type { ShellyBaseState } from "../shelly/types";
import type { MascotStatus, Mood, WrappedStats } from "./types";

/**
 * A slide is language-neutral: copy lives in i18n (EN + RO) and is referenced by
 * key, and the big number is pre-formatted here. `big` is null when we have no
 * data, and the card then shows the "no data yet" line instead of a made-up number.
 */
export type Slide = {
  id: string;
  /** Spotify-style background accent. */
  accent: string;
  emoji: string;
  /** Pose of the real Shelly rig drawn on the slide and its story card. */
  shellyState: ShellyBaseState;
  titleKey: StringKey;
  /** Shown under the big value; the empty-state key is used when `big` is null. */
  bodyKey: StringKey;
  emptyKey: StringKey;
  big: string | null;
  /** Overrides the translated title for data we cannot key (e.g. crew name). */
  titleText?: string;
  /** Small line under the body: "Plaja Squad · 4" on the status card. */
  crewLine?: string | null;
};

const fmt = (n: number | null, suffix = ""): string | null =>
  n === null ? null : `${Math.round(n).toLocaleString("en-US")}${suffix}`;

/** One decimal, dropped when it is .0: "6.5h", "7h", "2.4 L". */
const fmt1 = (n: number | null, suffix: string): string | null =>
  n === null ? null : `${Number(n.toFixed(1))}${suffix}`;

/** Hard-coded, ordered "Spotify Wrapped" deck: personal stats first, then Shelly's. */
export function buildSlides(stats: WrappedStats): Slide[] {
  const { personal, mascot } = stats;
  return [
    { id: "intro", accent: "#00ff00", emoji: "🐚", shellyState: "idle", titleKey: "wrappedIntroTitle", bodyKey: "wrappedIntroBody", emptyKey: "wrappedIntroBody", big: stats.displayName },
    { id: "steps", accent: "#19e3ff", emoji: "👟", shellyState: "hyper", titleKey: "wrappedStepsTitle", bodyKey: "wrappedStepsBody", emptyKey: "wrappedEmpty", big: fmt(personal.steps) },
    { id: "water", accent: "#3a86ff", emoji: "💧", shellyState: "idle", titleKey: "wrappedWaterTitle", bodyKey: "wrappedWaterBody", emptyKey: "wrappedEmpty", big: fmt1(personal.waterMl === null ? null : personal.waterMl / 1000, " L") },
    { id: "sleep", accent: "#8b5cff", emoji: "😴", shellyState: "sleepy", titleKey: "wrappedSleepTitle", bodyKey: "wrappedSleepBody", emptyKey: "wrappedEmpty", big: fmt1(personal.sleepHours, "h") },
    { id: "mascot-days", accent: "#ffe600", emoji: "🌴", shellyState: "idle", titleKey: "wrappedDaysTitle", bodyKey: "wrappedDaysBody", emptyKey: "wrappedEmpty", big: fmt(mascot.daysAlive) },
    { id: "mascot-burns", accent: "#ff5a3c", emoji: "🔥", shellyState: "sunburnt", titleKey: "wrappedBurnsTitle", bodyKey: "wrappedBurnsBody", emptyKey: "wrappedEmpty", big: fmt(mascot.sunburns) },
    { id: "mascot-low", accent: "#e100ff", emoji: "🫠", shellyState: "low_health", titleKey: "wrappedLowTitle", bodyKey: "wrappedLowBody", emptyKey: "wrappedEmpty", big: fmt(mascot.lowestHealth, "%") },
    { id: "outro", accent: "#00ff00", emoji: "🎟️", shellyState: "idle", titleKey: "wrappedOutroTitle", bodyKey: "wrappedOutroBody", emptyKey: "wrappedOutroBody", big: null },
  ];
}

const MOOD_EMOJI = { happy: "😎", sunburnt: "🥵", thirsty: "🥤", tired: "😴", lonely: "🥺" } as const;
const MOOD_KEY = {
  happy: "moodHappy",
  sunburnt: "moodSunburnt",
  thirsty: "moodThirsty",
  tired: "moodTired",
  lonely: "moodLonely",
} as const satisfies Record<string, StringKey>;

/** The avatar engine's pose, in the five moods the share copy knows. */
export function moodFromState(state: ShellyBaseState): Mood {
  switch (state) {
    case "sunburnt":
      return "sunburnt";
    case "dry":
      return "thirsty";
    case "sad":
      return "lonely";
    case "sleepy":
    case "low_health":
      return "tired";
    default:
      return "happy";
  }
}

/**
 * The "group mascot status" story card: the crew's Shelly as it looks right
 * now, with its health and the crew's name and size. A null health (no data)
 * shows the empty line instead of a made-up number.
 */
export function buildStatusSlide(status: MascotStatus): Slide {
  const mood = status.mood;
  const crewLine =
    status.crewName === null
      ? null
      : status.members === null
        ? status.crewName
        : `${status.crewName} · ${status.members}`;
  return {
    id: "status",
    accent:
      mood === "sunburnt"
        ? "#ff5a3c"
        : mood === "thirsty"
          ? "#19e3ff"
          : mood === "tired"
            ? "#8b5cff"
            : mood === "lonely"
              ? "#e100ff"
              : "#00ff00",
    emoji: mood ? MOOD_EMOJI[mood] : "🐚",
    shellyState: status.shellyState,
    titleKey: mood ? MOOD_KEY[mood] : "statusTitle",
    bodyKey: "statusBody",
    emptyKey: "statusEmpty",
    big: status.health === null ? null : `${Math.round(status.health)}%`,
    crewLine,
  };
}
