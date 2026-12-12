import { describe, expect, test } from "bun:test";
import { EMPTY_MASCOT_STATUS, EMPTY_WRAPPED_STATS } from "../src/share/types";
import { bigFontSize, BEACH_PLEASE_HANDLE, STORY_CAPTION } from "../src/share/storyCard";
import { FESTIVAL_END, isWrappedUnlocked } from "../src/share/wrappedGate";
import { buildSlides, buildStatusSlide, moodFromState } from "../src/share/wrappedSlides";
import { buildWrappedStats } from "../src/share/wrappedStats";
import { standaloneShellySvg } from "../src/share/shellySnapshot";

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

describe("wrapped gate (shipping dates)", () => {
  test("uses the 2026 edition end, so Wrapped is open today", () => {
    expect(FESTIVAL_END.toISOString()).toBe("2026-07-12T20:59:59.000Z");
    expect(isWrappedUnlocked(new Date("2026-12-12T12:00:00Z"), FESTIVAL_END, false)).toBe(true);
    expect(isWrappedUnlocked(new Date("2026-07-11T12:00:00Z"), FESTIVAL_END, false)).toBe(false);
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
      personal: { steps: 12345.6, waterMl: 2400, sleepHours: 6.5 },
      mascot: { lowestHealth: 12, sunburns: 3, daysAlive: 4 },
    });
    const big = Object.fromEntries(slides.map((s) => [s.id, s.big]));
    expect(big).toMatchObject({
      intro: "Sam",
      steps: "12,346",
      water: "2.4 L",
      sleep: "6.5h",
      "mascot-low": "12%",
    });
  });
  test("every slide poses the real Shelly rig", () => {
    const states = Object.fromEntries(buildSlides(EMPTY_WRAPPED_STATS).map((s) => [s.id, s.shellyState]));
    expect(states).toMatchObject({ sleep: "sleepy", "mascot-burns": "sunburnt", "mascot-low": "low_health" });
  });
});

describe("status slide", () => {
  test("empty status has no health number", () => {
    expect(buildStatusSlide(EMPTY_MASCOT_STATUS).big).toBeNull();
  });

  test("uses the crew name and size we actually have", () => {
    const s = buildStatusSlide({ ...EMPTY_MASCOT_STATUS, crewName: "Plaja Squad", members: 4 });
    expect(s.crewLine).toBe("Plaja Squad · 4");
  });
  test("mood picks title and health is shown", () => {
    const s = buildStatusSlide({ crewName: "X", shellyState: "dry", mood: "thirsty", health: 41.7, members: 3 });
    expect(s.titleKey).toBe("moodThirsty");
    expect(s.big).toBe("42%");
    expect(s.shellyState).toBe("dry");
  });
  test("avatar states map to share moods", () => {
    expect(moodFromState("sunburnt")).toBe("sunburnt");
    expect(moodFromState("dry")).toBe("thirsty");
    expect(moodFromState("sad")).toBe("lonely");
    expect(moodFromState("low_health")).toBe("tired");
    expect(moodFromState("idle")).toBe("happy");
  });
});

describe("wrapped is linked to the stats sync", () => {
  const synced = { user_id: 1, steps: 8000, sleep_hours: 5.25, water_ml: 1750, updated_at: "2026-07-10T12:00:00Z" };
  test("uses synced steps, water and sleep", () => {
    const w = buildWrappedStats({ displayName: "Sam", liveSteps: null, synced });
    expect(w.personal).toEqual({ steps: 8000, waterMl: 1750, sleepHours: 5.25 });
    expect(w.displayName).toBe("Sam");
  });
  test("the live phone count wins when it is ahead of the last sync", () => {
    expect(buildWrappedStats({ displayName: null, liveSteps: 9100, synced }).personal.steps).toBe(9100);
    expect(buildWrappedStats({ displayName: null, liveSteps: 100, synced }).personal.steps).toBe(8000);
  });
  test("never-synced zeros become 'no data', not a fake 0", () => {
    const zeros = { ...synced, steps: 0, sleep_hours: 0, water_ml: 0 };
    const w = buildWrappedStats({ displayName: null, liveSteps: null, synced: zeros });
    expect(w.personal).toEqual({ steps: null, waterMl: null, sleepHours: null });
    expect(buildWrappedStats({ displayName: null, liveSteps: null, synced: null })).toEqual(EMPTY_WRAPPED_STATS);
  });
});

describe("shelly on the story", () => {
  const markup =
    '<div class="shelly-stage shelly-state-sunburnt"><svg viewBox="0 0 320 320" width="640" class="shelly-svg"><g class="shell-part"></g></svg></div>';
  test("rig markup becomes a standalone, tinted SVG", () => {
    const svg = standaloneShellySvg(markup, "sunburnt")!;
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg).toContain('class="shelly-svg shelly-state-sunburnt"');
    expect(svg).toContain(".shelly-state-sunburnt .shell-part");
    expect(svg.endsWith("</svg>")).toBe(true);
    expect(svg).not.toContain("<div");
  });
  test("no svg, no image", () => {
    expect(standaloneShellySvg("<div></div>", "idle")).toBeNull();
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
