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

/** Small repeatable random numbers, so the sky is the same every time it is drawn. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A field of stars as one box-shadow list: cheap to draw, and it can drift as one piece. */
function starField(seed: number, count: number, size: number, colors: string[]) {
  const rand = seeded(seed);
  return Array.from({ length: count }, () => {
    const x = (rand() * 200).toFixed(1);
    const y = (rand() * 100).toFixed(1);
    const color = colors[Math.floor(rand() * colors.length)];
    return `${x}vw ${y}vh 0 ${(rand() * size).toFixed(1)}px ${color}`;
  }).join(",");
}

const STARS_FAR = starField(7, 110, 0.6, ["#ffffff", "#cfe8ff", "#9dffa0"]);
const STARS_NEAR = starField(23, 34, 1.6, ["#ffffff", "#00ff00", "#eaffea"]);

/**
 * The backdrop is outer space: two layers of drifting stars, a ringed planet
 * and a moon that glide to a new spot on every slide, a comet now and then,
 * and the festival name passing by in outline. The whole sky slides sideways
 * a little with each slide, so the deck feels like one trip.
 */
function WrappedBackdrop({ index }: { index: number }) {
  const band = "BEACH, PLEASE! ✦ SHELLY ✦ ".repeat(6);
  return (
    <div className={`wrapped-bg wb-v${index % 3}`} style={{ "--shift": index } as CSSProperties} aria-hidden>
      <span className="wb-blob wb-blob-a" />
      <span className="wb-blob wb-blob-b" />

      <div className="wb-sky">
        <div className="wb-stars wb-stars-far">
          <i style={{ boxShadow: STARS_FAR }} />
          <i style={{ boxShadow: STARS_FAR }} />
        </div>
        <div className="wb-stars wb-stars-near">
          <i style={{ boxShadow: STARS_NEAR }} />
          <i style={{ boxShadow: STARS_NEAR }} />
        </div>
      </div>

      <div className="wb-marquee">
        <div className="wb-row">
          <span>{band}</span>
          <span>{band}</span>
        </div>
      </div>

      {/* the ringed planet, in the slide's colour */}
      <svg className="wb-planet" viewBox="0 0 200 200">
        <defs>
          <radialGradient id="wb-planet-fill" cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" style={{ stopColor: "color-mix(in srgb, var(--accent) 70%, #fff)" }} />
            <stop offset="0.55" style={{ stopColor: "var(--accent)" }} />
            <stop offset="1" style={{ stopColor: "color-mix(in srgb, var(--accent) 35%, #050509)" }} />
          </radialGradient>
          <clipPath id="wb-planet-clip">
            <circle cx="100" cy="100" r="56" />
          </clipPath>
        </defs>
        <ellipse cx="100" cy="100" rx="96" ry="24" fill="none" stroke="#00ff00" strokeWidth="5" opacity="0.5" transform="rotate(-18 100 100)" />
        <circle cx="100" cy="100" r="56" fill="url(#wb-planet-fill)" />
        <g clipPath="url(#wb-planet-clip)" fill="#050509" opacity="0.22">
          <rect x="30" y="74" width="140" height="9" rx="4.5" />
          <rect x="30" y="98" width="140" height="14" rx="7" />
          <rect x="30" y="126" width="140" height="7" rx="3.5" />
        </g>
        <path d="M8.7 129.7A96 24 -18 0 0 191.3 70.3" fill="none" stroke="#00ff00" strokeWidth="5" strokeLinecap="round" />
      </svg>

      {/* a cratered moon */}
      <svg className="wb-moon" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="46" fill="#1b2a1f" stroke="#00ff00" strokeWidth="2.5" />
        <g fill="#0c140e" stroke="#00ff00" strokeWidth="1.5" opacity="0.8">
          <circle cx="34" cy="38" r="10" />
          <circle cx="64" cy="58" r="14" />
          <circle cx="42" cy="72" r="6" />
          <circle cx="68" cy="28" r="5" />
        </g>
      </svg>

      {[0, 1, 2].map((i) => (
        <span key={i} className={`wb-comet wb-comet-${i}`} />
      ))}
    </div>
  );
}

/** The little rocket that drops him off. Drawn pointing up. */
function Spaceship() {
  return (
    <svg className="wr-ship" viewBox="0 0 120 170" aria-hidden>
      <defs>
        <linearGradient id="wr-ship-body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#aab2bb" />
          <stop offset="0.4" stopColor="#ffffff" />
          <stop offset="1" stopColor="#7d868f" />
        </linearGradient>
      </defs>
      <path className="wr-flame" d="M44 126q16 50 16 40q0 10 16-40z" fill="#00ff00" />
      <path className="wr-flame wr-flame-in" d="M51 126q9 28 9 22q0 6 9-22z" fill="#eaffea" />
      <path d="M36 92l-22 34 26-8zM84 92l22 34-26-8z" fill="#2a3038" stroke="#07090b" strokeWidth="3" strokeLinejoin="round" />
      <path d="M60 6C88 32 92 84 82 126H38C28 84 32 32 60 6z" fill="url(#wr-ship-body)" stroke="#07090b" strokeWidth="3" strokeLinejoin="round" />
      <path d="M41 30q19-10 38 0" fill="none" stroke="#00ff00" strokeWidth="4" strokeLinecap="round" />
      <circle cx="60" cy="62" r="17" fill="#020604" stroke="#07090b" strokeWidth="7" />
      <circle cx="60" cy="62" r="17" fill="none" stroke="#c9a24a" strokeWidth="3.5" />
      <path d="M50 58q3-8 11-9" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      <rect x="37" y="104" width="46" height="7" fill="#00ff00" />
      <rect x="44" y="124" width="32" height="8" rx="2" fill="#2a3038" stroke="#07090b" strokeWidth="2" />
    </svg>
  );
}

/** The meteor he rides in on. Drawn travelling down and to the left, tail streaming behind. */
function Meteor() {
  return (
    <svg className="wr-rock" viewBox="-70 -70 140 140" aria-hidden>
      <defs>
        <linearGradient id="wr-rock-tail" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style={{ stopColor: "var(--accent)" }} stopOpacity="0.7" />
          <stop offset="0.5" style={{ stopColor: "var(--accent)" }} stopOpacity="0.25" />
          <stop offset="1" style={{ stopColor: "var(--accent)" }} stopOpacity="0" />
        </linearGradient>
        <radialGradient id="wr-rock-fill" cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#5b6b60" />
          <stop offset="0.6" stopColor="#2b362f" />
          <stop offset="1" stopColor="#111814" />
        </radialGradient>
      </defs>
      <g transform="rotate(-53)">
        <g className="wr-rock-tail">
          <path d="M0-40Q150-18 300 0Q150 18 0 40z" fill="url(#wr-rock-tail)" />
          <path d="M0-20Q90-8 180 0Q90 8 0 20z" fill="#fff" opacity="0.35" />
        </g>
      </g>
      <path
        d="M-52-14L-30-40L8-46L44-28L56 6L40 36L4 46L-34 38L-56 12z"
        fill="url(#wr-rock-fill)"
        stroke="#00ff00"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <g fill="#0c140e" stroke="#00ff00" strokeWidth="1.5" opacity="0.75">
        <circle cx="-20" cy="2" r="11" />
        <circle cx="22" cy="14" r="8" />
        <circle cx="14" cy="-22" r="6" />
      </g>
      <path d="M-46-12L-28-34L4-40" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.35" />
    </svg>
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
      <WrappedBackdrop index={index} />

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
        {/* Three arrivals take turns: dropped off by rocket, sailing in on his own, riding a meteor right across the screen. */}
        <div className={`wrapped-shelly ${["wr-entry-ship", "wr-entry-fly", "wr-entry-rock"][index % 3]}`} aria-hidden>
          <span className="wr-spot" />
          {index % 3 === 0 && (
            <div className="wr-ship-x">
              <Spaceship />
            </div>
          )}
          {/* One wrapper per direction of travel, so each can ease on its own and the path comes out as a curve. */}
          <div className="wr-astro">
            <div className="wr-astro-y">
              {/* The meteor sits inside his own wrapper, so the two can never drift apart. */}
              {index % 3 === 2 && <Meteor />}
              <div className="wr-drift-x">
                <div className="wr-drift-y">
                  <AstroRig state={slide.shellyState} action={null} className="astro-still" style={{ height: 200 }} seated={index % 3 === 2} />
                </div>
              </div>
            </div>
          </div>
        </div>
        {card.big && (
          <div className="wr-big-wrap">
            <BigValue text={card.big} delayMs={2400} />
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
