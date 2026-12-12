import { invoke, isTauri } from "@tauri-apps/api/core";
import { STORY_CAPTION } from "./storyCard";

export type ShareResult = "instagram" | "shared" | "downloaded" | "cancelled" | "unsupported";

/** Blob -> raw base64 (no data: prefix), for the native plugin. */
export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function copyCaption(): Promise<void> {
  try {
    await navigator.clipboard.writeText(STORY_CAPTION);
  } catch {
    // clipboard blocked: the handle is on the image anyway
  }
}

/**
 * Share a story image. Order of preference:
 * 1. Android app: native plugin opens Instagram's "add to story" screen.
 * 2. Browser: the system share sheet (works with Instagram and any other app).
 * 3. Browser: download the PNG.
 *
 * The desktop Tauri shell has no share sheet and no download handler, so it
 * reports "unsupported" instead of claiming a file was saved.
 * Instagram can't take a caption, so we copy it to the clipboard first.
 */
export async function shareStory(png: Blob): Promise<ShareResult> {
  await copyCaption();

  if (isTauri()) {
    try {
      const res = await invoke<{ status: string }>("plugin:instagram-share|share_story", {
        imageBase64: await blobToBase64(png),
      });
      if (res.status === "opened") return "instagram";
      // status "unsupported" means a desktop build: no share sheet, no download.
      if (res.status === "unsupported") return "unsupported";
      // "no_instagram": fall through to the share sheet if this device has one.
    } catch {
      // plugin missing/failed: fall through
    }
  }

  const file = new File([png], "shelly-story.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: STORY_CAPTION });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
    }
  }

  // Some engines (Firefox, WebKit) ignore clicks on anchors that are not in the
  // document, so attach it before clicking.
  const url = URL.createObjectURL(png);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.style.display = "none";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}
