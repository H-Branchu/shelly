import { useMemo } from "react";
import type { WardrobeSelection } from "../../../src/shelly/types";
import { Bubble, Note, camera } from "../bits";
import { H, NEON, PINK, RED, W, YELLOW, inCubic, outBack, outCubic, seg } from "../lib";
import { CREW, Crowd, Person, makeCrowd } from "../People";
import { HomeScreen, Phone } from "../Phone";
import { Caption, Header } from "../ui";
import { World, toScreen } from "../World";

const BORING = [
  ["WARNING", "Hydration reminder: drink 250 ml of water now."],
  ["WARNING", "Sun exposure limit exceeded. Seek shade."],
  ["REMINDER", "You have not rested in 6 hours."],
];
/** Shelly's own lines, as the app writes them. */
const FUN: [string, string, string][] = [
  ["Shelly · now", "Crispy sunburnt! Get to shade", RED],
  ["Shelly · now", "Running on 3h of sleep and vibes. Nap in the shade?", "#8b5cff"],
  ["Shelly · now", "Parched! Buy water asap", "#19e3ff"],
  ["Shelly · now", "Crew apart >30m — Shelly misses the squad", PINK],
];
const LOOKS: WardrobeSelection[] = [
  { hat: "none", glasses: "none" },
  { hat: "bucket", glasses: "shades" },
  { hat: "crown", glasses: "heart" },
  { hat: "cap", glasses: "star" },
  { hat: "wizard", glasses: "round" },
  { hat: "sailor", glasses: "pixel" },
  { hat: "crown", glasses: "shades" },
];
const NAMES = ["No outfit", "Rave Bucket", "Spiked Crown", "Cap", "Wizard", "Sailor", "Spiked Crown"];
const SPOTS: [number, number][] = [
  [398, 536],
  [409, 541],
  [420, 535],
  [431, 541],
];
const SAID = [
  [0, 8.0, "who gave it a crown"],
  [2, 8.8, "keep the shades"],
  [3, 9.6, "post it"],
] as const;

/** It never nags: no warnings, just a mascot that is fun to open. */
export function S08({ t }: { t: number }) {
  const crowd = useMemo(() => makeCrowd(41, 46, 440, 520, 110, 50).filter((p) => Math.abs(p.x - 414) > 30 || Math.abs(p.y - 538) > 14), []);
  const view = camera(t, [
    [0, 462, 500, 190],
    [14, 456, 502, 172],
  ]);
  const look = t < 6.5 ? 0 : Math.min(LOOKS.length - 1, 1 + Math.floor((t - 6.5) / 0.62));
  const laugh = t > 7.8;
  const at = (p: readonly [number, number]) => toScreen(view, W, p);
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <World view={view} width={W} height={H} dim={0.42}>
        <Crowd people={crowd} t={t} opacity={0.4} />
        {SPOTS.map(([x, y], i) => (
          <Person key={i} x={x} y={y} t={t + i} {...CREW[i]} s={1.25} holding="phone" arm={seg(t, 4.6 + i * 0.1, 5.0 + i * 0.1) * 0.8} face={t < 4.6 ? "flat" : "smile"} flip={i % 2 === 1} />
        ))}
      </World>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(5,5,9,0.55) 0%, rgba(5,5,9,0.1) 45%, rgba(5,5,9,0.88) 76%)" }} />
      <Header label="IT NEVER NAGS" n={8} />

      {/* the alerts nobody wants */}
      {t < 4.7 &&
        BORING.map(([title, body], i) => {
          const inP = seg(t, 0.3 + i * 0.25, 0.7 + i * 0.25, outCubic);
          const strike = seg(t, 2.4 + i * 0.3, 2.75 + i * 0.3, outCubic);
          const drop = seg(t, 3.7 + i * 0.12, 4.4 + i * 0.12, inCubic);
          return (
            <div key={i} style={{ position: "absolute", left: 70 + i * 26, top: 150 + i * 128, width: 760, padding: "16px 24px", borderRadius: 10, background: "#c9c9ce", color: "#3a3a44", opacity: inP * (1 - drop), transform: `translate(${(1 - inP) * -80}px, ${drop * 500}px) rotate(${(i - 1) * 1.5 + drop * (i - 1) * 14}deg)`, zIndex: 18 }}>
              <div style={{ fontSize: 18, fontWeight: 900, letterSpacing: 2 }}>{title}</div>
              <div style={{ fontSize: 30, fontWeight: 700 }}>{body}</div>
              <div style={{ position: "absolute", left: -14, top: "50%", height: 9, width: `calc(${strike * 100}% + ${strike * 28}px)`, background: RED, borderRadius: 5, transform: "rotate(-3deg)", boxShadow: "0 0 18px rgba(255,90,60,0.7)" }} />
            </div>
          );
        })}

      {/* what Shelly says instead */}
      <div style={{ position: "absolute", left: 70, top: 136, display: "flex", flexDirection: "column", gap: 14, zIndex: 18 }}>
        {FUN.map(([title, body, tone], i) => {
          const p = seg(t, 4.8 + i * 0.45, 5.25 + i * 0.45, outBack) * (1 - seg(t, 7.3 + i * 0.06, 7.7 + i * 0.06));
          return (
            <div key={i} style={{ transform: `translateX(${(1 - p) * -200}px) scale(${0.9 + 0.1 * p})`, transformOrigin: "0 50%", opacity: Math.max(0, Math.min(1, p * 1.5)) }}>
              <Note title={title} body={body} tone={tone} />
            </div>
          );
        })}
      </div>

      {/* the crew reacting to the outfits */}
      {laugh &&
        SAID.map(([i, when, text]) => {
          const [sx, sy] = at([SPOTS[i][0], SPOTS[i][1] - 23]);
          return (
            <Bubble key={i} x={sx} y={sy} p={seg(t, when, when + 0.3, outBack) * (1 - seg(t, when + 2.4, when + 2.8))} size={30}>
              {text}
            </Bubble>
          );
        })}

      <Phone x={1545} y={560} scale={1.08}>
        <HomeScreen state="idle" wardrobe={LOOKS[look]} health={86} status="Thriving & hydrated fr" chip={look ? `Wardrobe · ${NAMES[look]}` : "Squad's together"} chipTone={look ? YELLOW : "#3dff8f"} />
      </Phone>

      <Caption t={t} at={2.4} out={4.4}>
        No warnings.<br />
        <span style={{ color: RED }}>No lectures.</span>
      </Caption>
      <Caption t={t} at={7.8} out={10.3}>
        Dress it up.<br />
        <span style={{ color: YELLOW }}>Show your friends.</span>
      </Caption>
      <Caption t={t} at={10.7}>
        People open it because<br />
        <span style={{ color: NEON, fontSize: 110 }}>it's fun</span>
      </Caption>
    </div>
  );
}
