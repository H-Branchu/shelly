import { useMemo } from "react";
import { camera } from "../bits";
import { H, NEON, W, outBack, seg } from "../lib";
import { CREW, Crowd, Person, makeCrowd } from "../People";
import { HomeScreen, JoinScreen, Phone, ShellyScreen } from "../Phone";
import { Caption, Header, Tag } from "../ui";
import { World, toScreen } from "../World";

const SPOTS: [number, number][] = [
  [404, 512],
  [414, 519],
  [425, 513],
  [435, 520],
];
const JOIN = [1.3, 1.9, 2.5, 3.1];

/** One crew, one Shelly: the friends scan a code and the same astronaut lands on every phone. */
export function S05({ t }: { t: number }) {
  const crowd = useMemo(() => makeCrowd(17, 50, 440, 520, 90, 40).filter((p) => Math.abs(p.x - 420) > 26 || Math.abs(p.y - 516) > 14), []);
  const view = camera(t, [
    [0, 455, 505, 150],
    [10.5, 455, 505, 138],
  ]);
  const joined = JOIN.filter((j) => t >= j).length;
  const shared = seg(t, 3.7, 4.2);
  const px = 1545;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <World view={view} width={W} height={H} dim={0.12}>
        <Crowd people={crowd} t={t} opacity={0.55} />
        {/* what ties them together */}
        {t > 5.6 && <ellipse cx="420" cy="514" rx={30 * seg(t, 5.6, 6.3)} ry={15 * seg(t, 5.6, 6.3)} fill="rgba(0,255,0,0.1)" stroke={NEON} strokeWidth="0.6" strokeDasharray="2 1.6" strokeDashoffset={-t * 4} />}
        {SPOTS.map(([x, y], i) => (
          <Person key={i} x={x} y={y} t={t + i} {...CREW[i]} s={1.05} holding="phone" arm={seg(t, 0.5 + i * 0.15, 1.0 + i * 0.15)} flip={i % 2 === 1} face={t > 3.8 ? "smile" : "flat"} />
        ))}
      </World>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(5,5,9,0) 45%, rgba(5,5,9,0.85) 78%)" }} />
      <Header label="ONE CREW, ONE SHELLY" n={5} />

      {/* a scan beam from each friend to the code */}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, zIndex: 9 }}>
        {SPOTS.map(([x, y], i) => {
          const [sx, sy] = toScreen(view, W, [x + (i % 2 ? -6 : 6), y - 9]);
          const p = seg(t, JOIN[i] - 0.25, JOIN[i] + 0.1) * (1 - seg(t, JOIN[i] + 0.3, JOIN[i] + 0.7));
          return <line key={i} x1={sx} y1={sy} x2={px - 60} y2={470} stroke={CREW[i].color} strokeWidth={5} strokeDasharray="14 10" strokeDashoffset={-t * 220} opacity={p} strokeLinecap="round" />;
        })}
      </svg>

      {/* the same Shelly above every head */}
      {SPOTS.map(([x, y], i) => {
        const [sx, sy] = toScreen(view, W, [x, y - 17]);
        const p = seg(t, 3.9 + i * 0.12, 4.3 + i * 0.12, outBack);
        if (p <= 0) return null;
        return (
          <Phone key={i} x={sx} y={sy - 95 + Math.sin(t * 2 + i) * 4} scale={0.2 * p} glow={CREW[i].color}>
            <ShellyScreen state="idle" label={CREW[i].name} tone={CREW[i].color} />
          </Phone>
        );
      })}

      <Phone x={px} y={560} scale={1.08}>
        <HomeScreen state="idle" health={84} status="Thriving & hydrated fr" chip="Squad's together" crewLine="THE SUNBURNT 4 · 4 friends, one Shelly" />
        <div style={{ position: "absolute", inset: 0, background: "#050509", opacity: 1 - shared, transform: `translateY(${-shared * 60}px)`, zIndex: 30 }}>
          <JoinScreen joined={joined} />
        </div>
      </Phone>

      <div style={{ position: "absolute", left: 70, top: 130, zIndex: 20 }}>
        <Tag t={t} at={0.7} out={3.6}>Code · link · QR</Tag>
      </div>
      <Caption t={t} at={3.5} out={5.4}>
        Up to <span style={{ color: NEON }}>8 friends</span>.<br />One Shelly.
      </Caption>
      <Caption t={t} at={5.7}>
        Looking after Shelly =<br />
        <span style={{ color: NEON }}>looking after each other</span>
      </Caption>
    </div>
  );
}
