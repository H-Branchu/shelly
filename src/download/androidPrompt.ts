/**
 * The "get the Android app" nudge shown to people who open Shelly in a browser.
 * Pure logic only, so it can be tested without React or Tauri.
 */

export const ANDROID_RELEASES_URL =
  "https://github.com/H-Branchu/shelly/releases/tag/android-builds";

// sessionStorage, not localStorage: closing the pop-up hides it for this tab
// only, so every fresh open of the site asks again. It holds no personal data.
const DISMISSED_KEY = "shelly.androidPromptDismissed";

export function shouldShowAndroidPrompt({
  inTauri,
  dismissed,
}: {
  inTauri: boolean;
  dismissed: boolean;
}): boolean {
  // Inside the native app the user already has it.
  return !inTauri && !dismissed;
}

export function isDismissed(storage: Pick<Storage, "getItem"> = sessionStorage): boolean {
  try {
    return storage.getItem(DISMISSED_KEY) === "1";
  } catch {
    // Storage can throw in private modes; showing the prompt again is harmless.
    return false;
  }
}

export function dismiss(storage: Pick<Storage, "setItem"> = sessionStorage): void {
  try {
    storage.setItem(DISMISSED_KEY, "1");
  } catch {
    // Same as above: worst case it shows again on reload.
  }
}
