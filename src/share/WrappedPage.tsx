import { useMemo, useState } from "react";
import { useLang } from "../auth/i18n";
import { ShareStoryButton, slideToCard } from "./ShareStoryButton";
import { EMPTY_WRAPPED_STATS, type WrappedStats } from "./types";
import { isWrappedUnlocked } from "./wrappedGate";
import { buildSlides } from "./wrappedSlides";
import "./share.css";

const PREVIEW = import.meta.env.VITE_WRAPPED_PREVIEW === "1";

/** Spotify-style tap-through slideshow. Stats default to empty until wired up. */
export function WrappedPage({ stats = EMPTY_WRAPPED_STATS }: { stats?: WrappedStats }) {
  const { t } = useLang();
  const slides = useMemo(() => buildSlides(stats), [stats]);
  const [index, setIndex] = useState(0);

  if (!isWrappedUnlocked(new Date(), undefined, PREVIEW)) {
    return (
      <main className="wrapped wrapped-locked">
        <div className="wrapped-emoji">🔒</div>
        <p>{t("wrappedLocked")}</p>
      </main>
    );
  }

  const slide = slides[index];
  const card = slideToCard(slide, t);
  const last = index === slides.length - 1;

  return (
    <main className="wrapped" style={{ background: `linear-gradient(${slide.accent}, #14142b)` }}>
      <div className="wrapped-progress" aria-hidden>
        {slides.map((s, i) => (
          <span key={s.id} className={i <= index ? "on" : ""} />
        ))}
      </div>
      <button
        type="button"
        className="wrapped-tap"
        aria-label={t("wrappedNext")}
        onClick={() => setIndex((i) => Math.min(i + 1, slides.length - 1))}
      >
        <div className="wrapped-emoji">{card.emoji}</div>
        <h1>{card.title}</h1>
        {card.big && <div className="wrapped-big">{card.big}</div>}
        <p>{card.body}</p>
      </button>
      <ShareStoryButton slide={slide} />
      {last && (
        <button type="button" onClick={() => setIndex(0)}>
          ↺
        </button>
      )}
    </main>
  );
}
