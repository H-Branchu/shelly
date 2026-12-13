import { useMemo } from "react";
import { camera } from "../bits";
import { H, NEON, PINK, W, YELLOW, outBack, seg } from "../lib";
import { CREW, Crowd, Person, makeCrowd } from "../People";
import { GoalsScreen, Phone, type Goal } from "../Phone";
import { Caption, Header } from "../ui";
import { World } from "../World";

/** The app's five daily goals, with the sponsor and prize of each (backend/rewards.py). */
const DAYS: { pct: number; logo: string; prize: string; long: string }[] = [
  { pct: 50, logo: "/bplogo.svg", prize: "Free water", long: "Free water for everyone in the crew" },
  { pct: 65, logo: "/sponsors/kola-pop.webp", prize: "15% off", long: "15% off fast food · Kola-Pop" },
  { pct: 70, logo: "/sponsors/ridr.webp", prize: "20% off", long: "20% off at Ridr" },
  { pct: 75, logo: "/sponsors/kola-pop.webp", prize: "30% off", long: "30% off fast food · Kola-Pop" },
  { pct: 75, logo: "/sponsors/kola-pop.webp", prize: "30% off", long: "30% off fast food · Kola-Pop" },
];
const SPOTS: [number, number][] = [
  [310, 648],
  [321, 653],
  [332, 647],
  [343, 653],
];

/** A crew goal and a sponsor prize every day; the story streak ends in a ticket giveaway. */
export function S09({ t }: { t: number }) {
  const crowd = useMemo(() => makeCrowd(51, 70, 330, 640, 90, 36).filter((p) => Math.abs(p.x - 326) > 30 || Math.abs(p.y - 650) > 12), []);
  const view = camera(t, [
    [0, 380, 622, 200],
    [14.5, 372, 626, 180],
  ]);
  const goals: Goal[] = DAYS.map((d, i) => ({ day: i + 1, logo: d.logo, pct: d.pct, prize: d.prize, fill: seg(t, 0.9 + i * 0.7, 1.7 + i * 0.7) }));
  const streak = seg(t, 7.0, 9.6, (p) => p) * 5;
  const ticket = seg(t, 10.3, 11.0, outBack);
  const party = t > 10.6;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <World view={view} width={W} height={H} dim={0.4}>
        <Crowd people={crowd} t={t} opacity={0.45} />
        {SPOTS.map(([x, y], i) => (
          <Person key={i} x={x} y={y - (party ? Math.abs(Math.sin(t * 7 + i * 1.3)) * 3.2 : 0)} t={t + i} {...CREW[i]} s={1.25} arm={party ? 1 : !party && t > 6.8 ? 0.8 : 0} face={party ? "wow" : "smile"} holding={!party && t > 6.8 ? "phone" : null} flip={i % 2 === 1} />
        ))}
      </World>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(5,5,9,0.6) 0%, rgba(5,5,9,0.15) 45%, rgba(5,5,9,0.88) 76%)" }} />
      <Header label="A PRIZE EVERY DAY" n={9} />

      {/* a prize drops as each day's goal is reached */}
      <div style={{ position: "absolute", left: 70, top: 130, zIndex: 18 }}>
        {DAYS.slice(0, 4).map((d, i) => {
          const p = seg(t, [4.4, 5.3, 5.8, 6.3][i], [4.4, 5.3, 5.8, 6.3][i] + 0.4, outBack) * (1 - seg(t, 9.7, 10.1));
          if (p <= 0) return null;
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 22, width: 800, marginBottom: 14, padding: "14px 22px", borderRadius: 26, background: "rgba(13,13,19,0.96)", border: `2px solid ${NEON}`, boxShadow: "0 0 26px rgba(0,255,0,0.3), 0 12px 34px rgba(0,0,0,0.5)", transform: `translateY(${(1 - p) * -60}px) scale(${0.85 + 0.15 * p})`, transformOrigin: "0 50%", opacity: Math.min(1, p * 1.6) }}>
              <div style={{ width: 96, height: 68, borderRadius: 12, background: d.logo.endsWith(".webp") ? "#fff" : "#050509", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <img src={d.logo} alt="" style={{ maxWidth: 84, maxHeight: 56, objectFit: "contain" }} />
              </div>
              <div>
                <div style={{ fontSize: 19, fontWeight: 900, letterSpacing: 2, color: NEON }}>
                  DAY {i + 1} · CREW AVERAGE ≥ {d.pct}%
                </div>
                <div style={{ fontSize: 33, fontWeight: 900, lineHeight: 1.1 }}>{d.long}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* the day-five prize */}
      {ticket > 0 && (
        <div style={{ position: "absolute", left: 70, top: 170, width: 900, transform: `rotate(${-4 + 4 * ticket}deg) scale(${ticket})`, transformOrigin: "20% 50%", zIndex: 19 }}>
          <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: 3, color: PINK, marginBottom: 14 }}>5 DAYS · 5 STORIES · THE WHOLE CREW</div>
          <div style={{ display: "flex", borderRadius: 26, overflow: "hidden", boxShadow: `0 0 80px rgba(255,230,0,${0.35 + 0.15 * Math.sin(t * 3)}), 0 20px 60px rgba(0,0,0,0.6)` }}>
            <div style={{ flex: 1, background: `linear-gradient(120deg, #ffe600, #ffb703 ${50 + 20 * Math.sin(t * 1.5)}%, #ffe600)`, color: "#050509", padding: "30px 38px" }}>
              <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: 3 }}>GIVEAWAY ENTRY</div>
              <div style={{ fontSize: 76, fontWeight: 900, lineHeight: 0.98, letterSpacing: -2, marginTop: 6 }}>NEXT YEAR'S TICKETS</div>
              <div style={{ fontSize: 26, fontWeight: 800, marginTop: 12 }}>Beach, Please! · the whole crew goes in</div>
            </div>
            <div style={{ width: 190, background: "#050509", borderLeft: "5px dashed #ffe600", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <img src="/bplogo.svg" alt="" style={{ width: 130 }} />
            </div>
          </div>
        </div>
      )}

      <Phone x={1545} y={560} scale={1.08} glow={t > 10.2 ? "rgba(255,230,0,0.4)" : undefined}>
        <GoalsScreen goals={goals} streak={streak} />
      </Phone>

      <Caption t={t} at={7.0} out={9.0}>
        Share Shelly to your story<br />
        <span style={{ color: PINK }}>every day</span>
      </Caption>
      <Caption t={t} at={9.4}>
        Day five: <span style={{ color: YELLOW }}>the big one</span>
      </Caption>
      <div style={{ position: "absolute", left: 70, bottom: 26, fontSize: 17, color: "#8a8a94", fontWeight: 600, zIndex: 25 }}>Sponsor offers shown are demo offers inside the prototype.</div>
    </div>
  );
}
