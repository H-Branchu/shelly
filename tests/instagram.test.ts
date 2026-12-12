import { beforeEach, describe, expect, mock, test } from "bun:test";

let tauri = true;
let invokeResult: unknown = { status: "opened" };
let invokeError: Error | null = null;
const calls: Array<[string, unknown]> = [];

mock.module("@tauri-apps/api/core", () => ({
  isTauri: () => tauri,
  invoke: async (cmd: string, args: unknown) => {
    calls.push([cmd, args]);
    if (invokeError) throw invokeError;
    return invokeResult;
  },
}));

const { shareStory } = await import("../src/share/instagram");
const { STORY_CAPTION } = await import("../src/share/storyCard");

let clipboard = "";
let shared: unknown = null;

function setup(nav: Record<string, unknown> = {}) {
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    writable: true,
    value: { clipboard: { writeText: async (t: string) => void (clipboard = t) }, ...nav },
  });
}

const png = new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" });

beforeEach(() => {
  tauri = true;
  invokeResult = { status: "opened" };
  invokeError = null;
  calls.length = 0;
  clipboard = "";
  shared = null;
  setup();
});

describe("shareStory", () => {
  test("opens Instagram through the plugin and copies the caption", async () => {
    expect(await shareStory(png)).toBe("instagram");
    expect(clipboard).toBe(STORY_CAPTION);
    expect(calls[0][0]).toBe("plugin:instagram-share|share_story");
    expect((calls[0][1] as { imageBase64: string }).imageBase64).toBe("iVBORw==");
  });

  test("falls back to the share sheet when Instagram is missing", async () => {
    invokeResult = { status: "no_instagram" };
    setup({ canShare: () => true, share: async (d: unknown) => void (shared = d) });
    expect(await shareStory(png)).toBe("shared");
    expect(shared).toBeTruthy();
  });

  test("desktop builds report unsupported instead of faking a download", async () => {
    invokeResult = { status: "unsupported" };
    expect(await shareStory(png)).toBe("unsupported");
  });

  test("falls back when the plugin throws", async () => {
    invokeError = new Error("boom");
    setup({ canShare: () => true, share: async () => {} });
    expect(await shareStory(png)).toBe("shared");
  });

  test("cancelling the share sheet is not an error", async () => {
    tauri = false;
    setup({
      canShare: () => true,
      share: async () => {
        throw new DOMException("x", "AbortError");
      },
    });
    expect(await shareStory(png)).toBe("cancelled");
    expect(calls.length).toBe(0);
  });
});
