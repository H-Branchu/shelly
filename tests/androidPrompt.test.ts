import { describe, expect, test } from "bun:test";
import {
  ANDROID_RELEASES_URL,
  dismiss,
  isDismissed,
  shouldShowAndroidPrompt,
} from "../src/download/androidPrompt";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe("android download prompt", () => {
  test("shows on the web until dismissed", () => {
    expect(shouldShowAndroidPrompt({ inTauri: false, dismissed: false })).toBe(true);
    expect(shouldShowAndroidPrompt({ inTauri: false, dismissed: true })).toBe(false);
  });

  test("never shows inside the native app", () => {
    expect(shouldShowAndroidPrompt({ inTauri: true, dismissed: false })).toBe(false);
  });

  test("dismiss is remembered by the storage", () => {
    const storage = memoryStorage();
    expect(isDismissed(storage)).toBe(false);
    dismiss(storage);
    expect(isDismissed(storage)).toBe(true);
  });

  test("broken storage falls back to showing the prompt", () => {
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };
    expect(() => dismiss(broken)).not.toThrow();
    expect(isDismissed(broken)).toBe(false);
  });

  test("points at the Android builds release", () => {
    expect(ANDROID_RELEASES_URL).toBe(
      "https://github.com/H-Branchu/shelly/releases/tag/android-builds",
    );
  });
});
