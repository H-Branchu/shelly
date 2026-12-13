import { useMemo } from "react";
import { Ripple, Sun, camera, walk } from "../bits";
import { H, NEON, PINK, RED, W, outBack, seg, tween } from "../lib";
import { CREW, Crowd, Person, makeCrowd } from "../People";
import { HomeScreen, Phone, ShellyScreen } from "../Phone";
import { Caption, Header } from "../ui";
import { World, toScreen } from "../World";

const TOGETHER: [number, number][] = [
  [520, 612],
  [529, 617],
  [538, 611],
  [546, 618],
];
const APART: [number, number][] = [
  [322, 628],
  [640, 552],
  [402, 400],
  [516, 458],
];
const SPOT: [number, number] = [442, 530];
const MEET: [number, number][] = [
  [434, 534],
  [441, 539],
  [449, 533],
  [456, 539],
];

/** Too much sun turns Shelly red; the crew drifting apart makes it sad; one tap brings everyone back. */
export function S07({ t }: { t: number }) {
  const crowd = useMemo(() => [...makeCrowd(31, 50, 470, 520, 190, 120)].sort((a, b) => a.y - b.y), []);
  const view = camera(t, [
    [0, 545, 606, 96],
    [4.4, 545, 606, 90],
    [5.6, 500, 520, 400],
    [9.4, 500, 520, 400],
    [10.4, 470, 528, 300],
    [15, 462, 530, 150],
  ]);
  const people = CREW.map((c, i) => {
    const out = walk(t, 4.8 + i * 0.1, 6.7, TOGETHER[i], APART[i]);
    const back = walk(t, 10.5, 12.2 + i * 0.1, APART[i], MEET[i]);
    return { ...c, ...(t < 10.5 ? out : back) };
  });
  const burn = seg(t, 0.8, 4.2, (p) => p) * 0.7 * (1 - seg(t, 5, 7));
  const big = seg(t, 5.2, 6.0);
  const s = 1 + big * 1.6;
  const minutes = tween(t, 5.0, 6.7, 0, 30, (p) => p);
  const sad = t >= 6.7 && t < 12.5;
  const pressed = seg(t, 9.3, 10.0, (p) => p);
  const reunited = t >= 12.5;
  const at = (p: readonly [number, number]) => toScreen(view, W, p);
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <World view={view} width={W} height={H} dim={0.1}>
        <Crowd people={crowd} t={t} opacity={0.45} />
        {/* the lines between friends stretch as they drift apart */}
        {t > 4.8 && t < 13 && (
          <g opacity={seg(t, 5.2, 6) * (1 - seg(t, 12.4, 13))}>
            {people.map((p, i) => {
              const q = people[(i + 1) % 4];
              return <line key={i} x1={p.x} y1={p.y - 8} x2={q.x} y2={q.y - 8} stroke={sad ? PINK : "#f4f4f6"} strokeWidth="1.1" strokeDasharray="5 4" opacity="0.8" />;
            })}
          </g>
        )}
        {/* the meeting spot */}
        {t > 10.1 && (
          <g transform={`translate(${SPOT[0]} ${SPOT[1]})`}>
            <g transform={`translate(0 ${-(1 - seg(t, 10.1, 10.6, outBack)) * 60}) scale(${1.4})`}>
              <path d="M0 0C-7-9-9-13-9-17a9 9 0 0 1 18 0c0 4-2 8-9 17z" fill={NEON} stroke="#07090b" strokeWidth="0.8" />
              <circle cx="0" cy="-17" r="3.6" fill="#07090b" />
            </g>
          </g>
        )}
        <Ripple x={SPOT[0]} y={SPOT[1]} t={t} at={10.6} color={NEON} r={46} count={4} />
        {people.map((p, i) => (
          <Person key={i} x={p.x} y={p.y} t={t + i} color={p.color} hair={p.hair} skin={p.skin} walk={p.walk} flip={p.flip} s={s * (t > 12 ? 1 - seg(t, 12, 14) * 0.45 : 1)} burn={burn} sweat={t > 1.5 && t < 4.6} face={reunited ? "smile" : sad ? "sad" : t > 2 && t < 4.8 ? "hot" : "flat"} holding={t > 7.4 && t < 10.4 ? "phone" : null} arm={t > 7.4 && t < 10.4 ? 0.8 : reunited ? 0.5 + 0.5 * Math.sin(t * 8 + i) : 0} />
        ))}
      </World>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(5,5,9,0) 42%, rgba(5,5,9,0.88) 74%)" }} />
      <Sun x={tween(t, 0, 4.4, 220, 330)} y={tween(t, 0, 4.4, 260, 300)} r={tween(t, 0.4, 4.2, 70, 150)} t={t} label={`UV ${Math.round(tween(t, 0.6, 4, 6, 10, (p) => p))}`} opacity={seg(t, 0.2, 0.7) * (1 - seg(t, 4.6, 5.2))} />
      <Header label="IT REACTS BEFORE YOU DO" n={7} />

      {/* sad on everyone's phone */}
      {sad &&
        people.map((p, i) => {
          const [sx, sy] = at([p.x, p.y - 17 * s]);
          const pop = seg(t, 6.8 + i * 0.12, 7.2 + i * 0.12, outBack) * (1 - seg(t, 10.2, 10.6));
          if (pop <= 0) return null;
          return (
            <Phone key={i} x={sx} y={sy - 80} scale={0.17 * pop} glow={PINK}>
              <ShellyScreen state="sad" label="Missing the crew" tone={PINK} />
            </Phone>
          );
        })}

      {/* the timer */}
      <div style={{ position: "absolute", left: 70, top: 140, zIndex: 20, opacity: seg(t, 5.0, 5.4) * (1 - seg(t, 9.2, 9.8)) }}>
        <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: 2, color: "#a3a3ad" }}>CREW APART FOR</div>
        <div style={{ fontSize: 150, fontWeight: 900, lineHeight: 1, color: minutes >= 30 ? PINK : "#f4f4f6", fontVariantNumeric: "tabular-nums", textShadow: "0 6px 40px #000" }}>
          {String(Math.floor(minutes)).padStart(2, "0")}:{minutes >= 30 ? "00" : String(Math.floor((minutes % 1) * 60)).padStart(2, "0")}
        </div>
      </div>

      <Phone x={1545} y={560} scale={1.08}>
        <HomeScreen
          state={t < 2.0 ? "idle" : t < 5.4 ? "sunburnt" : sad ? "sad" : "idle"}
          action={t > 2.0 && t < 3.7 ? "get_burnt" : null}
          health={t < 5 ? tween(t, 2.0, 4.4, 80, 58) : sad ? 52 : tween(t, 12.5, 13.6, 52, 74)}
          status={t < 2.0 ? "Thriving & hydrated fr" : t < 5.4 ? "Crispy sunburnt! Get to shade" : sad ? "Shelly misses the squad" : "Thriving & hydrated fr"}
          chip={t < 2.0 ? "UV 8 · 20 min in the sun" : t < 5.4 ? "UV 10 · 38 min in the sun" : sad ? "Crew apart >30m" : "Squad's together"}
          chipTone={t < 2.0 ? "#ffe600" : t < 5.4 ? RED : sad ? PINK : "#3dff8f"}
          press={t > 9.2 && t < 10.3 ? { id: "meet", p: pressed } : null}
          toast={
            t > 2.8 && t < 4.9
              ? { title: "Shelly", body: "Crispy sunburnt! Get to shade", p: seg(t, 2.8, 3.2) * (1 - seg(t, 4.5, 4.9)), tone: RED }
              : t > 10.5 && t < 14.4
                ? { title: "Ana · meet up", body: "Meet at our spot. Pin dropped.", p: seg(t, 10.5, 10.9) * (1 - seg(t, 14, 14.4)) }
                : null
          }
        />
      </Phone>
      {/* the finger on MEET UP */}
      {t > 9.0 && t < 10.4 && (
        <div style={{ position: "absolute", left: 1545 + 159 - 30, top: 560 + 78 - 30, width: 60, height: 60, borderRadius: 30, border: `5px solid ${NEON}`, background: "rgba(0,255,0,0.25)", transform: `scale(${1.6 - 0.6 * seg(t, 9.0, 9.4)})`, opacity: seg(t, 9.0, 9.2) * (1 - seg(t, 10.1, 10.4)), zIndex: 40 }} />
      )}

      <Caption t={t} at={2.1} out={4.6}>
        Shelly turns red<br />
        <span style={{ color: RED }}>before you do</span>
      </Caption>
      <Caption t={t} at={6.8} out={9.0}>
        Sad on <span style={{ color: PINK }}>everyone's</span> phone
      </Caption>
      <Caption t={t} at={9.3} out={12.2}>
        One tap:<br />
        <span style={{ color: NEON }}>"Meet at our spot"</span>
      </Caption>
      <Caption t={t} at={12.5}>
        Back <span style={{ color: NEON }}>together</span>
      </Caption>
    </div>
  );
}
