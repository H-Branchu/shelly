import type { AvatarEvaluation } from "./avatarEngine";
import { SHELLY_ACTIONS, type ShellyActionAnimation } from "./types";

type StatusCode = AvatarEvaluation["statusCode"];

/**
 * The studio animation that walks Shelly into a new stage when the stats (not
 * a tap) move it there: the sun gets it, the night was short, a 3rd drink
 * lands. In a crew the server picks the status, so every phone plays the same
 * one. Stages with no matching animation (dry, crew apart) just change pose.
 */
export function transitionAction(prev: StatusCode, next: StatusCode): ShellyActionAnimation | null {
  if (prev === next) return null;
  switch (next) {
    case "sunburnt":
      return "get_burnt";
    case "sleep_deprived":
    case "energy_crash":
    case "alcohol_crash":
      return "become_sleepy";
    case "too_drunk":
    case "low_health":
      return "get_dizzy";
    case "alcohol_buzz":
      return "drink_potion";
    case "hyper_wings":
      return "energy_boost";
    case "stuffed":
      return "burp";
    default:
      // Back from dry: show the gulp that fixed it.
      return prev === "dehydrated" && next !== "dehydrated" ? "drink_water" : null;
  }
}

export function actionDurationMs(action: ShellyActionAnimation): number {
  return SHELLY_ACTIONS.find((a) => a.id === action)?.durationMs ?? 1900;
}
