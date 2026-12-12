import { useState } from "react";
import { useLang, type StringKey } from "../auth/i18n";
import { shareStory } from "./instagram";
import { cardToPngBlob, type StoryCard } from "./storyCard";
import type { Slide } from "./wrappedSlides";
import "./share.css";

/** Resolve a language-neutral slide into the translated text the card draws. */
export function slideToCard(slide: Slide, t: (k: StringKey) => string): StoryCard {
  const empty = slide.big === null && slide.id !== "outro";
  return {
    accent: slide.accent,
    emoji: slide.emoji,
    title: t(slide.titleKey),
    big: slide.big,
    body: t(empty ? slide.emptyKey : slide.bodyKey),
  };
}

/** Renders the slide as a story image and hands it to Instagram (or the share sheet). */
export function ShareStoryButton({ slide, label }: { slide: Slide; label?: StringKey }) {
  const { t } = useLang();
  const [state, setState] = useState<"idle" | "busy" | "done" | "downloaded" | "failed">("idle");

  async function onClick() {
    setState("busy");
    try {
      const result = await shareStory(await cardToPngBlob(slideToCard(slide, t)));
      setState(result === "downloaded" ? "downloaded" : result === "cancelled" ? "idle" : "done");
    } catch {
      setState("failed");
    }
  }

  const message =
    state === "done" ? t("shareDone") : state === "downloaded" ? t("shareDownloaded") : state === "failed" ? t("shareFailed") : null;

  return (
    <div className="share-box">
      <button type="button" className="auth-submit" disabled={state === "busy"} onClick={() => void onClick()}>
        {state === "busy" ? t("shareBusy") : t(label ?? "shareStory")}
      </button>
      {message && <p className="crew-small" role="status">{message}</p>}
    </div>
  );
}
