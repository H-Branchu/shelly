import { useState } from "react";
import { useLang, type StringKey } from "../auth/i18n";
import { shareStory } from "./instagram";
import { renderShellyImage } from "./shellySnapshot";
import { cardToPngBlob, type StoryCard } from "./storyCard";
import type { Slide } from "./wrappedSlides";
import "./share.css";

/** Resolve a language-neutral slide into the translated text the card draws. */
export function slideToCard(slide: Slide, t: (k: StringKey) => string): StoryCard {
  const empty = slide.big === null && slide.id !== "outro";
  return {
    accent: slide.accent,
    emoji: slide.emoji,
    title: slide.titleText ?? t(slide.titleKey),
    big: slide.big,
    body: t(empty ? slide.emptyKey : slide.bodyKey),
    crewLine: slide.crewLine ?? null,
  };
}

type Props = {
  slide: Slide;
  label?: StringKey;
  /** Pill styling for the floating Home dock. */
  compact?: boolean;
  /** Called once the story image went to Instagram or the share sheet (or was saved). */
  onShared?: () => void;
};

/** Renders the slide as a story image and hands it to Instagram (or the share sheet). */
export function ShareStoryButton({ slide, label, compact = false, onShared }: Props) {
  const { t } = useLang();
  const [state, setState] = useState<"idle" | "busy" | "done" | "downloaded" | "failed" | "unsupported">(
    "idle",
  );

  async function onClick() {
    setState("busy");
    try {
      const shelly = await renderShellyImage(slide.shellyState);
      const result = await shareStory(await cardToPngBlob(slideToCard(slide, t), shelly));
      if (result === "instagram" || result === "shared" || result === "downloaded") onShared?.();
      setState(
        result === "downloaded"
          ? "downloaded"
          : result === "unsupported"
            ? "unsupported"
            : result === "cancelled"
              ? "idle"
              : "done",
      );
    } catch {
      setState("failed");
    }
  }

  const message =
    state === "done"
      ? t("shareDone")
      : state === "downloaded"
        ? t("shareDownloaded")
        : state === "unsupported"
          ? t("shareUnsupported")
          : state === "failed"
            ? t("shareFailed")
            : null;

  return (
    <div className={compact ? "share-box share-box-compact" : "share-box"}>
      <button
        type="button"
        className={compact ? "share-pill" : "auth-submit"}
        disabled={state === "busy"}
        onClick={() => void onClick()}
      >
        {state === "busy" ? t("shareBusy") : `📸 ${t(label ?? "shareStory")}`}
      </button>
      {message && (
        <p className="share-msg" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
