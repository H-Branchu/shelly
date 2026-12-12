import type { TimeOfDay } from "./types";

/** Which Costinești backdrop matches the phone's clock (the festival runs on local time). */
export function timeOfDayNow(date: Date = new Date()): TimeOfDay {
  const hour = date.getHours();
  if (hour >= 6 && hour < 11) return "morning";
  if (hour >= 11 && hour < 18) return "day";
  if (hour >= 18 && hour < 21) return "sunset";
  return "night";
}
