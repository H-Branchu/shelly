import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useLang } from "../auth/i18n";
import { AstroRig } from "../astro/AstroRig";
import { countText, parseCountable } from "./countUp";
import { ShareStoryButton, slideToCard } from "./ShareStoryButton";
import { EMPTY_WRAPPED_STATS, type WrappedStats } from "./types";
import { isWrappedUnlocked } from "./wrappedGate";
import { buildSlides } from "./wrappedSlides";
import "./share.css";

/** How long a slide stays up before moving on by itself (holding a finger on it pauses). */
const SLIDE_MS = 7000;
/** A press shorter than this is a tap (next / back); longer is a hold (pause). */
const TAP_MS = 250;

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** The big number counts up from zero; a name is spelled out letter by letter. */
function BigValue({ text, delayMs }: { text: string; delayMs: number }) {
  const countable = useMemo(() => parseCountable(text), [text]);
  const [shown, setShown] = useState(() => (countable && !reducedMotion() ? countText(countable, 0) : text));

  useEffect(() => {
    if (!countable || reducedMotion()) {
      setShown(text);
      return;
    }
    let frame = 0;
    const start = performance.now() + delayMs;
    const tick = (now: number) => {
      const p = (now - start) / 1300;
      setShown(countText(countable, Math.max(0, p)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [countable, text, delayMs]);

  if (!countable) {
    // Letters are grouped by word, so a long name wraps between words and never mid-word.
    let n = 0;
    const size = text.length <= 8 ? "4rem" : text.length <= 13 ? "3rem" : "2.3rem";
    return (
      <div className="wrapped-big wr-name" aria-label={text} style={{ fontSize: size }}>
        {text.split(/\s+/).map((word, w) => (
          <span key={w} className="wr-name-word" aria-hidden>
            {[...word].map((ch) => (
              <span key={n} className="wr-letter" style={{ "--i": n++ } as CSSProperties}>
                {ch}
              </span>
            ))}
          </span>
        ))}
      </div>
    );
  }
  return (
    <div className="wrapped-big wr-count" aria-label={text}>
      <span aria-hidden>{shown}</span>
    </div>
  );
}

/** A headline that rises word by word out of a mask. */
function RisingTitle({ text }: { text: string }) {
  return (
    <h1 aria-label={text}>
      {text.split(/\s+/).map((word, i) => (
        <span key={i} className="wr-mask" aria-hidden>
          <span className="wr-word" style={{ "--i": i } as CSSProperties}>
            {word}
          </span>
        </span>
      ))}
    </h1>
  );
}

/**
 * The moving backdrop: drifting colour blobs, a shape layer that changes from
 * slide to slide, and the festival name scrolling past in outline.
 */
function WrappedBackdrop({ variant }: { variant: number }) {
  const band = "BEACH, PLEASE! ✦ SHELLY ✦ ".repeat(6);
  return (
    <div className="wrapped-bg" aria-hidden>
      <span className="wb-blob wb-blob-a" />
      <span className="wb-blob wb-blob-b" />
      <span className="wb-blob wb-blob-c" />
      <div key={variant} className={`wb-shapes wb-shapes-${variant}`}>
        {variant === 0 && [0, 1, 2, 3].map((i) => <span key={i} className="wb-ring" style={{ "--i": i } as CSSProperties} />)}
        {variant === 1 && <span className="wb-stripes" />}
        {variant === 2 && <span className="wb-grid" />}
      </div>
      <div className="wb-marquee">
        {[0, 1, 2].map((row) => (
          <div key={row} className={`wb-row wb-row-${row}`}>
            <span>{band}</span>
            <span>{band}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Spotify-style tap-through slideshow, opened from Home as a fullscreen overlay
 * (the same pattern as Shelly's studio) so it does not need a tab of its own.
 * Tap the right side for the next slide and the left for the previous one;
 * hold to pause. Slides also move on by themselves, shown by the progress bar.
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
  const [direction, setDirection] = useState<"next" | "back">("next");
  const [paused, setPaused] = useState(false);
  const pressedAt = useRef(0);

  function go(step: 1 | -1) {
    setDirection(step === 1 ? "next" : "back");
    setIndex((i) => Math.min(slides.length - 1, Math.max(0, i + step)));
  }

  // Fullscreen overlay: Escape must always get you out; arrow keys move between slides.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  function onPressStart(e: PointerEvent<HTMLElement>) {
    if ((e.target as HTMLElement).closest("button")) return;
    pressedAt.current = performance.now();
    setPaused(true);
  }

  function onPressEnd(e: PointerEvent<HTMLElement>) {
    if (!pressedAt.current) return;
    const held = performance.now() - pressedAt.current;
    pressedAt.current = 0;
    setPaused(false);
    if (held > TAP_MS) return;
    const { left, width } = e.currentTarget.getBoundingClientRect();
    go(e.clientX - left < width / 3 ? -1 : 1);
  }

  if (!isWrappedUnlocked()) {
    return (
      <main className="wrapped wrapped-locked">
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

  return (
    <main
      className={`wrapped${paused ? " is-paused" : ""}`}
      style={{ "--accent": slide.accent } as CSSProperties}
      onPointerDown={onPressStart}
      onPointerUp={onPressEnd}
      onPointerCancel={() => {
        pressedAt.current = 0;
        setPaused(false);
      }}
    >
      <WrappedBackdrop variant={index % 3} />

      <div className="wrapped-topbar">
        <div className="wrapped-progress" aria-hidden>
          {slides.map((s, i) => (
            <span key={s.id} className={i < index ? "done" : ""}>
              {i === index && (
                <i
                  key={slide.id}
                  className="wr-fill"
                  style={{ animationDuration: `${SLIDE_MS}ms` }}
                  onAnimationEnd={() => !last && go(1)}
                />
              )}
            </span>
          ))}
        </div>
        <button type="button" className="wrapped-close" onClick={onClose} aria-label={t("wrappedClose")}>
          ✕
        </button>
      </div>

      <div key={slide.id} className={`wrapped-stage wr-${direction}`}>
        <span className="wrapped-brand">Shelly × Beach, Please!</span>
        <RisingTitle text={card.title} />
        {/* The same astronaut and mood the story card draws, so what you see is what you share. */}
        <div className="wrapped-shelly" aria-hidden>
          <span className="wr-spot" />
          <AstroRig state={slide.shellyState} action={null} className="astro-still" style={{ height: 200 }} />
        </div>
        {card.big && (
          <div className="wr-big-wrap">
            <BigValue text={card.big} delayMs={650} />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <span key={i} className="wr-spark" style={{ "--i": i } as CSSProperties} aria-hidden>
                ✦
              </span>
            ))}
          </div>
        )}
        <p className="wr-body">{card.body}</p>
        {card.crewLine && <p className="wrapped-crew wr-body">{card.crewLine}</p>}
      </div>

      {/* Sweeps across on every change, in the colour of the slide that is coming in. */}
      <span key={`wipe-${index}`} className={`wr-wipe wr-wipe-${direction}`} aria-hidden />

      <div className="wrapped-controls">
        <button type="button" className="wrapped-nav" onClick={() => go(-1)} disabled={index === 0} aria-label="←">
          ←
        </button>
        {last ? (
          <button
            type="button"
            className="wrapped-nav"
            onClick={() => {
              setDirection("back");
              setIndex(0);
            }}
          >
            ↺
          </button>
        ) : (
          <button type="button" className="wrapped-nav primary" onClick={() => go(1)}>
            {t("wrappedNext")} →
          </button>
        )}
      </div>

      <ShareStoryButton slide={slide} compact />
    </main>
  );
}
