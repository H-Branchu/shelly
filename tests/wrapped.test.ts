import { describe, expect, test } from "bun:test";
import { EMPTY_MASCOT_STATUS, EMPTY_WRAPPED_STATS } from "../src/share/types";
import { bigFontSize, BEACH_PLEASE_HANDLE, STORY_CAPTION } from "../src/share/storyCard";
import { isWrappedUnlocked } from "../src/share/wrappedGate";
import { buildSlides, buildStatusSlide } from "../src/share/wrappedSlides";

describe("wrapped gate", () => {
  const end = new Date("2027-08-15T20:00:00Z");
  test("locked until the festival ends", () => {
    expect(isWrappedUnlocked(new Date("2027-08-15T19:59:59Z"), end)).toBe(false);
    expect(isWrappedUnlocked(new Date("2027-08-15T20:00:00Z"), end)).toBe(false);
    expect(isWrappedUnlocked(new Date("2027-08-15T20:00:01Z"), end)).toBe(true);
  });
  test("preview switch unlocks early", () => {
    expect(isWrappedUnlocked(new Date("2027-01-01"), end, true)).toBe(true);
  });
});

describe("wrapped slides", () => {
  test("empty stats give no numbers, never a fake zero", () => {
    const slides = buildSlides(EMPTY_WRAPPED_STATS);
    expect(slides.map((s) => s.big)).toEqual(Array(slides.length).fill(null));
  });
  test("deck order: intro, personal, mascot, outro", () => {
    const ids = buildSlides(EMPTY_WRAPPED_STATS).map((s) => s.id);
    expect(ids[0]).toBe("intro");
    expect(ids.at(-1)).toBe("outro");
    expect(ids.indexOf("steps")).toBeLessThan(ids.indexOf("mascot-days"));
  });
  test("formats real stats", () => {
    const slides = buildSlides({
      displayName: "Sam",
      personal: { steps: 12345.6, waterBought: 7, hoursAwake: 30 },
      mascot: { lowestHealth: 12, sunburns: 3, daysAlive: 4 },
    });
    const big = Object.fromEntries(slides.map((s) => [s.id, s.big]));
    expect(big).toMatchObject({ intro: "Sam", steps: "12,346", awake: "30h", "mascot-low": "12%" });
  });
});

describe("status slide", () => {
  test("empty status has no health number", () => {
    expect(buildStatusSlide(EMPTY_MASCOT_STATUS).big).toBeNull();
  });
  test("mood picks title and health is shown", () => {
    const s = buildStatusSlide({ crewName: "X", mood: "thirsty", health: 41.7, members: 3 });
    expect(s.titleKey).toBe("moodThirsty");
    expect(s.big).toBe("42%");
  });
});

describe("story card", () => {
  test("tags Beach Please in image handle and caption", () => {
    expect(STORY_CAPTION).toContain(BEACH_PLEASE_HANDLE);
  });
  test("long text shrinks", () => {
    expect(bigFontSize("12")).toBeGreaterThan(bigFontSize("A very long display name"));
  });
});
