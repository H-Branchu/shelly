import { useEffect, useMemo, useState } from "react";
import { useLang } from "../auth/i18n";
import { ShareStoryButton, slideToCard } from "./ShareStoryButton";
import { EMPTY_WRAPPED_STATS, type WrappedStats } from "./types";
import { isWrappedUnlocked } from "./wrappedGate";
import { buildSlides } from "./wrappedSlides";
import "./share.css";

/**
 * Spotify-style tap-through slideshow, opened from Home as a fullscreen overlay
 * (the same pattern as Shelly's studio) so it does not need a tab of its own.
 */
export function WrappedPage({
  stats = EMPTY_WRAPPED_STATS,
  onClose,
}: {
  stats?: WrappedStats;
  onClose: () => void;
}) {
  const { t } = useLang();
  const slides = useMemo(() => buildSlides(stats), [stats]);
  const [index, setIndex] = useState(0);

  // Fullscreen overlay: Escape must always get you out.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  if (!isWrappedUnlocked()) {
    return (
      <main className="wrapped wrapped-locked">
        <div className="wrapped-emoji" aria-hidden>
          🔒
        </div>
        <p>{t("wrappedLocked")}</p>
        <button type="button" className="wrapped-close" onClick={onClose}>
          {t("wrappedClose")}
        </button>
      </main>
    );
  }

  const slide = slides[index];
  const card = slideToCard(slide, t);
  const last = index === slides.length - 1;
  // The slide accent is darkened toward the app's near-black so the neon
  // headline keeps its contrast (the raw pastel accents washed it out).
  const background = `linear-gradient(color-mix(in srgb, ${slide.accent} 45%, #050509), #050509)`;

  return (
    <main className="wrapped" style={{ background }}>
      <div className="wrapped-topbar">
        <div className="wrapped-progress" aria-hidden>
          {slides.map((s, i) => (
            <span key={s.id} className={i <= index ? "on" : ""} />
          ))}
        </div>
        <button type="button" className="wrapped-close" onClick={onClose} aria-label={t("wrappedClose")}>
          ✕
        </button>
      </div>

      <div className="wrapped-stage">
        <div className="wrapped-emoji" aria-hidden>
          {card.emoji}
        </div>
        <h1>{card.title}</h1>
        {card.big && <div className="wrapped-big">{card.big}</div>}
        <p>{card.body}</p>
        {card.crewLine && <p className="wrapped-crew">{card.crewLine}</p>}
      </div>

      <div className="wrapped-controls">
        <button
          type="button"
          className="wrapped-nav"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0}
        >
          ←
        </button>
        {last ? (
          <button type="button" className="wrapped-nav" onClick={() => setIndex(0)}>
            ↺
          </button>
        ) : (
          <button type="button" className="wrapped-nav primary" onClick={() => setIndex((i) => i + 1)}>
            {t("wrappedNext")} →
          </button>
        )}
      </div>

      <ShareStoryButton slide={slide} compact />
    </main>
  );
}
