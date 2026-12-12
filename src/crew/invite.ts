const IN_TAURI = "__TAURI_INTERNALS__" in window;

/**
 * Where invite links point. Set VITE_PUBLIC_URL to the deployed web app
 * (e.g. https://shelly.example.com) so links and QR codes work from the
 * desktop/phone app too. Without it, the web version uses its own address and
 * the native app shares just the code.
 */
const PUBLIC_URL: string | null =
  import.meta.env.VITE_PUBLIC_URL || (IN_TAURI ? null : window.location.origin);

/** K7PQM3XA -> K7PQ-M3XA, easier to read out loud. */
export function formatCode(code: string) {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

export function inviteLink(code: string): string | null {
  return PUBLIC_URL ? `${PUBLIC_URL.replace(/\/$/, "")}/?join=${code}` : null;
}

/** The code from an invite link the app was opened with (?join=K7PQM3XA). */
export function codeFromLink(): string {
  return new URLSearchParams(window.location.search).get("join") ?? "";
}

export function clearCodeFromLink() {
  const url = new URL(window.location.href);
  if (url.searchParams.has("join")) {
    url.searchParams.delete("join");
    window.history.replaceState(null, "", url);
  }
}
