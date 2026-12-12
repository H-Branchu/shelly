import { beforeEach, describe, expect, test } from "bun:test";

const store = new Map<string, string>();
(globalThis as { window?: unknown }).window ??= globalThis;
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  get length() {
    return store.size;
  },
  key: (i: number) => [...store.keys()][i] ?? null,
};

const { getOutfit, parseOutfit, selectOutfitUser, setOutfit } = await import("../src/shelly/outfit");
const { mergeDays, myStoryDays, nextFakeDay, recordStoryShare, selectStoryUser } = await import(
  "../src/rewards/storyFake"
);
const { GLASSES_OPTIONS, HAT_OPTIONS } = await import("../src/shelly/types");
const { standaloneShellySvg } = await import("../src/share/shellySnapshot");
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { AstroRig } = await import("../src/astro/AstroRig");

beforeEach(() => {
  store.clear();
  selectOutfitUser(null);
  selectStoryUser(null);
});

describe("outfit", () => {
  test("unknown or broken data becomes no outfit", () => {
    expect(parseOutfit(null)).toEqual({ hat: "none", glasses: "none" });
    expect(parseOutfit("{nope")).toEqual({ hat: "none", glasses: "none" });
    expect(parseOutfit('{"hat":"fedora","glasses":"star"}')).toEqual({ hat: "none", glasses: "star" });
  });

  test("is saved per account and the next account starts bare", () => {
    selectOutfitUser(1);
    setOutfit({ hat: "crown", glasses: "pixel" });
    selectOutfitUser(null);
    expect(getOutfit()).toEqual({ hat: "none", glasses: "none" });
    selectOutfitUser(2);
    expect(getOutfit()).toEqual({ hat: "none", glasses: "none" });
    selectOutfitUser(1);
    expect(getOutfit()).toEqual({ hat: "crown", glasses: "pixel" });
  });

  test("taking everything off forgets it", () => {
    selectOutfitUser(1);
    setOutfit({ hat: "cap", glasses: "none" });
    setOutfit({ hat: "none", glasses: "none" });
    expect([...store.keys()].some((k) => k.includes("outfit"))).toBe(false);
  });

  test("every item is in the list and shows up in the story picture", () => {
    for (const hat of HAT_OPTIONS.slice(1)) {
      const svg = standaloneShellySvg(
        renderToStaticMarkup(createElement(AstroRig, { state: "idle", action: null, wardrobe: { hat: hat.id, glasses: "none" } })),
      );
      expect(svg).toContain(`shelly-hat-${hat.id}`);
    }
    for (const g of GLASSES_OPTIONS.slice(1)) {
      const svg = standaloneShellySvg(
        renderToStaticMarkup(createElement(AstroRig, { state: "idle", action: null, wardrobe: { hat: "none", glasses: g.id } })),
      );
      expect(svg).toContain(`shelly-glasses-${g.id}`);
    }
  });
});

describe("story streak ticks", () => {
  test("during the festival only today ticks, once", () => {
    expect(nextFakeDay(3, 5, new Set())).toBe(3);
    expect(nextFakeDay(3, 5, new Set([3]))).toBeNull();
  });

  test("outside the festival each share fills the next empty day", () => {
    expect(nextFakeDay(0, 5, new Set())).toBe(1);
    expect(nextFakeDay(6, 5, new Set([1, 2]))).toBe(3);
    expect(nextFakeDay(0, 5, new Set([1, 2, 3, 4, 5]))).toBeNull();
  });

  test("merges with what the server already counted", () => {
    expect(mergeDays([true, false, false], new Set([3]))).toEqual([true, false, true]);
  });

  test("a share is remembered for the account and not shown to another", () => {
    selectStoryUser(7);
    expect(recordStoryShare(0, 5)).toBe(1);
    expect(recordStoryShare(0, 5)).toBe(2);
    selectStoryUser(8);
    expect(recordStoryShare(0, 5)).toBe(1);
    selectStoryUser(7);
    expect(recordStoryShare(0, 5)).toBe(3);
  });

  test("a share when the server already ticked today does nothing more", () => {
    selectStoryUser(7);
    expect(recordStoryShare(2, 5, [false, true])).toBeNull();
  });

  test("my row comes from the server's table", () => {
    expect(myStoryDays({ story: [{ user_id: 4, days: [true] }] }, 4)).toEqual([true]);
    expect(myStoryDays(null, 4)).toEqual([]);
  });
});
