import { useMemo } from "react";
import { AstroRig } from "../../../src/astro/AstroRig";
import { camera } from "../bits";
import { H, NEON, W, inCubic, outBack, outCubic, seg, tween } from "../lib";
import { Crowd, Person, makeCrowd } from "../People";
import { Header, Rise, Words } from "../ui";
import { World } from "../World";

/** A poster nobody reads gets knocked over, and Shelly arrives. */
export function S04({ t }: { t: number }) {
  const crowd = useMemo(() => makeCrowd(13, 40, 432, 520, 70, 30), []);
  const view = camera(t, [
    [0, 432, 512, 150],
    [2.6, 432, 512, 135],
  ]);
  const fall = seg(t, 2.1, 2.7, inCubic);
  const dim = tween(t, 2.3, 3.2, 0.1, 0.93);
  const land = seg(t, 2.9, 3.7, outBack);
  const bob = Math.sin(t * 1.6) * 12;
  // walkers pass the poster without looking
  const passers = [0, 1, 2, 3].map((i) => ({ x: 380 + ((t * 9 + i * 34) % 120), y: 523 + i * 3.2, i }));
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <World view={view} width={W} height={H} dim={dim}>
        {dim < 0.8 && (
          <>
            <Crowd people={crowd} t={t} opacity={0.6} />
            {/* the poster */}
            <g transform={`translate(432 518) rotate(${fall * 86}) translate(0 ${fall * 4})`} opacity={1 - seg(t, 2.6, 3.0)}>
              <rect x="-0.6" y="-22" width="1.2" height="22" fill="#5a5a66" />
              <rect x="-13" y="-40" width="26" height="19" rx="1" fill="#d6d6da" stroke="#8d8d98" strokeWidth="0.5" />
              <text x="0" y="-32.5" textAnchor="middle" fontSize="3.6" fontWeight="800" fill="#55555f">REMEMBER TO</text>
              <text x="0" y="-26.5" textAnchor="middle" fontSize="5.4" fontWeight="900" fill="#3a3a44">DRINK WATER</text>
              <text x="0" y="-22.8" textAnchor="middle" fontSize="1.9" fill="#77777f">Stay hydrated. Use sunscreen. Thank you.</text>
            </g>
            {passers.map((p) => (
              <Person key={p.i} x={p.x} y={p.y} t={t + p.i} color={["#ff2bd6", "#19e3ff", "#ffe600", "#8b5cff"][p.i]} walk={1} face="flat" s={0.85} holding={p.i === 1 ? "phone" : null} arm={p.i === 1 ? 0.7 : 0} />
            ))}
          </>
        )}
      </World>
      <Header label="POSTERS DON'T FIX THAT" n={4} />
      <Words t={t} at={0.5} out={2.4} text="Posters don't fix that." style={{ position: "absolute", left: 70, top: 150, fontSize: 96, fontWeight: 900, textTransform: "uppercase", textShadow: "0 6px 40px #000, 0 0 80px #000", zIndex: 20 }} />

      {/* Shelly arrives */}
      <div style={{ position: "absolute", left: 1010, top: 110, width: 820, height: 900, opacity: seg(t, 2.8, 3.1), zIndex: 15 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ position: "absolute", left: "50%", top: "52%", width: 480 + i * 170, height: 480 + i * 170, marginLeft: -(240 + i * 85), marginTop: -(240 + i * 85), borderRadius: "50%", border: `3px solid rgba(0,255,0,${0.5 - i * 0.14})`, transform: `scale(${seg(t, 3.0 + i * 0.12, 3.8 + i * 0.12, outCubic) * (1 + 0.02 * Math.sin(t * 2 + i))})`, boxShadow: i === 0 ? "0 0 90px rgba(0,255,0,0.35), inset 0 0 90px rgba(0,255,0,0.2)" : "none" }} />
        ))}
        <div style={{ position: "absolute", left: 0, right: 0, top: 70 + bob - (1 - land) * 700, display: "flex", justifyContent: "center", transform: `scale(${0.6 + 0.4 * land})` }}>
          <AstroRig state="idle" action={null} className="astro-still" style={{ height: 760 }} />
        </div>
      </div>
      <div style={{ position: "absolute", left: 70, top: 250, width: 960, zIndex: 20 }}>
        <Words t={t} at={2.9} out={5.6} text="Something you actually want to keep happy." style={{ fontSize: 80, fontWeight: 900, textTransform: "uppercase", lineHeight: 1.03 }} />
      </div>
      <div style={{ position: "absolute", left: 70, top: 230, width: 960, zIndex: 20 }}>
        <Rise t={t} at={5.9} style={{ fontSize: 46, fontWeight: 900, letterSpacing: 6, color: "#a3a3ad" }}>MEET</Rise>
        <div style={{ fontSize: 270, fontWeight: 900, color: NEON, lineHeight: 0.95, letterSpacing: -8, textShadow: "0 0 90px rgba(0,255,0,0.5)", opacity: t >= 6.0 ? 1 : 0, transform: `scale(${0.6 + 0.4 * seg(t, 6.0, 6.5, outBack)})`, transformOrigin: "0 60%" }}>SHELLY</div>
        <Rise t={t} at={7.1} style={{ fontSize: 50, fontWeight: 800, marginTop: 18 }}>a festival Tamagotchi for</Rise>
        <Rise t={t} at={8.8} style={{ marginTop: 14 }}>
          <img src="/bplogo-text.svg" alt="Beach, Please!" style={{ height: 190 }} />
        </Rise>
      </div>
    </div>
  );
}
