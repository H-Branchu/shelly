import type { StringKey } from "../auth/i18n";
import type { MascotStatus, WrappedStats } from "./types";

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

/** Hard-coded, ordered "Spotify Wrapped" deck: personal stats first, then Shelly's. */
export function buildSlides(stats: WrappedStats): Slide[] {
  const { personal, mascot } = stats;
  return [
    { id: "intro", accent: "#ff7a59", emoji: "🐚", titleKey: "wrappedIntroTitle", bodyKey: "wrappedIntroBody", emptyKey: "wrappedIntroBody", big: stats.displayName },
    { id: "steps", accent: "#2ec4b6", emoji: "👟", titleKey: "wrappedStepsTitle", bodyKey: "wrappedStepsBody", emptyKey: "wrappedEmpty", big: fmt(personal.steps) },
    { id: "water", accent: "#3a86ff", emoji: "💧", titleKey: "wrappedWaterTitle", bodyKey: "wrappedWaterBody", emptyKey: "wrappedEmpty", big: fmt(personal.waterBought) },
    { id: "awake", accent: "#8338ec", emoji: "🥱", titleKey: "wrappedAwakeTitle", bodyKey: "wrappedAwakeBody", emptyKey: "wrappedEmpty", big: fmt(personal.hoursAwake, "h") },
    { id: "mascot-days", accent: "#ffbe0b", emoji: "🌴", titleKey: "wrappedDaysTitle", bodyKey: "wrappedDaysBody", emptyKey: "wrappedEmpty", big: fmt(mascot.daysAlive) },
    { id: "mascot-burns", accent: "#ef476f", emoji: "🔥", titleKey: "wrappedBurnsTitle", bodyKey: "wrappedBurnsBody", emptyKey: "wrappedEmpty", big: fmt(mascot.sunburns) },
    { id: "mascot-low", accent: "#06d6a0", emoji: "🫠", titleKey: "wrappedLowTitle", bodyKey: "wrappedLowBody", emptyKey: "wrappedEmpty", big: fmt(mascot.lowestHealth, "%") },
    { id: "outro", accent: "#ff7a59", emoji: "🎟️", titleKey: "wrappedOutroTitle", bodyKey: "wrappedOutroBody", emptyKey: "wrappedOutroBody", big: null },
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

/**
 * The "group mascot status" story card.
 *
 * Health and mood are still null in the app (the crew health engine has not
 * landed), so the card uses the data we do have: the crew's name and size.
 * It never invents a health number.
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
    accent: mood === "sunburnt" ? "#ef476f" : mood === "thirsty" ? "#3a86ff" : mood === "tired" ? "#8338ec" : "#2ec4b6",
    emoji: mood ? MOOD_EMOJI[mood] : "🐚",
    titleKey: mood ? MOOD_KEY[mood] : "statusTitle",
    bodyKey: "statusBody",
    emptyKey: "statusEmpty",
    big: status.health === null ? null : `${Math.round(status.health)}%`,
    crewLine,
  };
}
