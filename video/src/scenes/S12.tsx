import { useEffect, useRef } from "react";
import { AstroRig } from "../../../src/astro/AstroRig";
import { H, NEON, PINK, W, outBack, outCubic, seeded, seg, tween } from "../lib";
import { Phone } from "../Phone";
import { Header, Rise, Words } from "../ui";
import { World, lookAt } from "../World";

const STARS = (() => {
  const r = seeded(77);
  return Array.from({ length: 90 }, () => ({ x: r() * W, y: r() * H, s: 1 + r() * 2.6, p: r() * 6 }));
})();

function Stars({ t }: { t: number }) {
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {STARS.map((s, i) => (
        <div key={i} style={{ position: "absolute", left: s.x, top: s.y, width: s.s, height: s.s, borderRadius: s.s, background: i % 7 === 0 ? NEON : "#fff", opacity: 0.35 + 0.3 * Math.sin(t * 1.3 + s.p) }} />
      ))}
    </div>
  );
}

type WrappedWindow = Window & { __slide?: (i: number) => void };

/** When it's over, the crew's real Wrapped plays: the app's own slideshow, in the phone. */
export function S12({ t }: { t: number }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const slide = t < 0.4 ? -1 : t < 3.6 ? 0 : t < 6.6 ? 1 : 2;
  useEffect(() => {
    try {
      (frame.current?.contentWindow as WrappedWindow | null)?.__slide?.(slide);
    } catch {
      // the frame is still loading
    }
  });
  return (
    <div style={{ position: "absolute", inset: 0, background: "#050509" }}>
      <World view={lookAt(470, 520, 700, W, H)} width={W} height={H} dim={0.9} />
      <Stars t={t} />
      <Header label="AFTER THE FESTIVAL" n={12} />
      <Phone x={tween(t, 0, 0.9, 1420, 1360, outCubic)} y={560} scale={1.12} rot={tween(t, 0, 0.9, 5, 2, outCubic)}>
        <iframe ref={frame} src="/video/wrapped.html" title="Wrapped" style={{ position: "absolute", inset: 0, width: 390, height: 844, border: 0, background: "#050509" }} />
      </Phone>
      <div style={{ position: "absolute", left: 70, top: 250, width: 980, zIndex: 20 }}>
        <Rise t={t} at={0.5} style={{ fontSize: 40, fontWeight: 900, letterSpacing: 5, color: "#a3a3ad" }}>
          WHEN IT'S OVER
        </Rise>
        <Words t={t} at={1.7} text="Every crew gets its own" style={{ fontSize: 92, fontWeight: 900, textTransform: "uppercase", lineHeight: 1.02, marginTop: 14 }} />
        <div style={{ fontSize: 186, fontWeight: 900, color: NEON, letterSpacing: -6, lineHeight: 1.05, textTransform: "uppercase", textShadow: "0 0 90px rgba(0,255,0,0.5)", opacity: t >= 3.0 ? 1 : 0, transform: `scale(${0.6 + 0.4 * seg(t, 3.0, 3.5, outBack)})`, transformOrigin: "0 60%" }}>Wrapped</div>
        <Rise t={t} at={4.6} style={{ fontSize: 38, fontWeight: 800, marginTop: 8, color: "#f4f4f6" }}>
          Your steps, your water, your crew's Shelly.
          <br />
          <span style={{ color: PINK }}>One more thing to share.</span>
        </Rise>
      </div>
    </div>
  );
}

/** The closing card. */
export function S13({ t }: { t: number }) {
  const land = seg(t, 0.2, 1.1, outBack);
  const bob = Math.sin(t * 1.5) * 14;
  return (
    <div style={{ position: "absolute", inset: 0, background: "#050509" }}>
      <World view={lookAt(470, 520, tween(t, 0, 8, 640, 600, (p) => p), W, H)} width={W} height={H} dim={0.9} />
      <Stars t={t} />
      <div style={{ position: "absolute", left: 1010, top: 80, width: 860, height: 940 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ position: "absolute", left: "50%", top: "50%", width: 500 + i * 180, height: 500 + i * 180, marginLeft: -(250 + i * 90), marginTop: -(250 + i * 90), borderRadius: "50%", border: `3px solid rgba(0,255,0,${0.5 - i * 0.14})`, transform: `scale(${seg(t, 0.3 + i * 0.12, 1.1 + i * 0.12, outCubic) * (1 + 0.02 * Math.sin(t * 2 + i))})`, boxShadow: i === 0 ? "0 0 100px rgba(0,255,0,0.35), inset 0 0 100px rgba(0,255,0,0.2)" : "none" }} />
        ))}
        <div style={{ position: "absolute", left: 0, right: 0, top: 80 + bob + (1 - land) * 600, display: "flex", justifyContent: "center", transform: `rotate(${Math.sin(t * 0.9) * 4}deg)` }}>
          <AstroRig state="idle" action={null} wardrobe={{ hat: "crown", glasses: "shades" }} className="astro-still" style={{ height: 760 }} />
        </div>
      </div>
      <div style={{ position: "absolute", left: 90, top: 150, width: 960, zIndex: 20 }}>
        <img src="/bplogo-text.svg" alt="Beach, Please!" style={{ height: 120, opacity: seg(t, 0.3, 0.8) }} />
        <div style={{ fontSize: 280, fontWeight: 900, color: NEON, lineHeight: 0.95, letterSpacing: -9, marginTop: 10, textShadow: "0 0 90px rgba(0,255,0,0.5)", opacity: t >= 0.7 ? 1 : 0, transform: `scale(${0.6 + 0.4 * seg(t, 0.7, 1.2, outBack)})`, transformOrigin: "0 60%" }}>SHELLY</div>
        <Words t={t} at={1.9} text="Keep it happy." style={{ fontSize: 86, fontWeight: 900, textTransform: "uppercase", lineHeight: 1.05, marginTop: 6 }} />
        <Words t={t} at={3.3} text="Keep each other safe." style={{ fontSize: 86, fontWeight: 900, textTransform: "uppercase", lineHeight: 1.05, color: NEON }} />
        <Rise t={t} at={4.6} style={{ fontSize: 30, fontWeight: 800, letterSpacing: 3, color: "#a3a3ad", marginTop: 40 }}>
          REACT · TAURI · PYTHON · FASTAPI
        </Rise>
      </div>
      <div style={{ position: "absolute", left: 90, bottom: 40, fontSize: 19, color: "#8a8a94", fontWeight: 600, opacity: seg(t, 4.8, 5.3), zIndex: 20 }}>
        Prototype. The wristband connection and sponsor offers are simulated in this demo. Shelly is not a medical service.
      </div>
    </div>
  );
}
