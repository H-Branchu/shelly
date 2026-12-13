import { useMemo } from "react";
import { Bubble, Ripple, camera, walk } from "../bits";
import { CYAN, H, NEON, RED, W, outBack, seg } from "../lib";
import { CREW, Crowd, Person, makeCrowd } from "../People";
import { HomeScreen, Phone } from "../Phone";
import { Caption, Header, Tag } from "../ui";
import { World, toScreen } from "../World";

const WATER: [number, number][] = [
  [335.8, 635.2],
  [506.1, 584.5],
  [463.5, 525.3],
  [627.7, 559.1],
];
const MEDICAL: [number, number][] = [
  [420.9, 567.6],
  [664.2, 618.3],
  [445.3, 347.9],
];
const HURT: [number, number] = [560, 520];
const FROM: [number, number][] = [
  [470, 600],
  [610, 470],
  [520, 440],
];
/** The app's own strings, in both of its languages. */
const PAIRS = [
  ["Meet at our spot", "Ne vedem la locul nostru"],
  ["Bring me water", "Adu-mi apă"],
  ["Thriving & hydrated fr", "Hidratat și fresh fr"],
];

/** No signal: the map still opens, SOS still reaches the crew, in two languages. */
export function S11({ t }: { t: number }) {
  const crowd = useMemo(() => makeCrowd(61, 60, 500, 520, 170, 110).sort((a, b) => a.y - b.y), []);
  const view = camera(t, [
    [0, 560, 505, 520],
    [5.0, 560, 505, 500],
    [5.9, 590, 515, 260],
    [9.0, 584, 515, 240],
    [12.5, 580, 515, 232],
  ]);
  const bars = 4 - Math.floor(seg(t, 0.3, 1.3, (p) => p) * 4);
  const hold = seg(t, 5.7, 6.4, (p) => p);
  const sent = t >= 6.4;
  const helpers = FROM.map((f, i) => walk(t, 6.7 + i * 0.1, 8.5 + i * 0.12, f, [HURT[0] + (i - 1) * 12, HURT[1] + 6 + (i % 2) * 4]));
  const ro = t >= 9.6 && Math.floor((t - 9.6) / 1.0) % 2 === 0;
  const at = (p: readonly [number, number]) => toScreen(view, W, p);
  const [hx, hy] = at([HURT[0], HURT[1] - 34]);
  const helping = t > 5.5 && t < 8.9;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <World view={view} width={W} height={H} dim={0.1}>
        <Crowd people={crowd} t={t} opacity={0.4} />
        {/* water and medical points stay on the map offline */}
        {t > 3.3 &&
          WATER.map(([x, y], i) => (
            <g key={`w${i}`} opacity={1 - seg(t, 5.0, 5.6)}>
              <Ripple x={x} y={y - 8} t={(t - 3.4 - i * 0.12) % 1.6} at={0} color={CYAN} r={30} count={2} />
              <circle cx={x} cy={y - 8} r={15 * seg(t, 3.4 + i * 0.12, 3.8 + i * 0.12, outBack)} fill="none" stroke={CYAN} strokeWidth="2.4" />
            </g>
          ))}
        {t > 4.1 &&
          MEDICAL.map(([x, y], i) => (
            <g key={`m${i}`} opacity={1 - seg(t, 5.0, 5.6)}>
              <Ripple x={x} y={y - 8} t={(t - 4.2 - i * 0.12) % 1.6} at={0} color={RED} r={30} count={2} />
              <circle cx={x} cy={y - 8} r={15 * seg(t, 4.2 + i * 0.12, 4.6 + i * 0.12, outBack)} fill="none" stroke={RED} strokeWidth="2.4" />
            </g>
          ))}
        {/* SOS: her location goes out to the crew */}
        {sent && t < 9.0 && (
          <>
            <Ripple x={HURT[0]} y={HURT[1]} t={((t - 6.4) % 1.5) + 0.001} at={0} color={RED} r={60} count={3} every={0.3} />
            {helpers.map((h, i) => (
              <line key={i} x1={HURT[0]} y1={HURT[1] - 6} x2={h.x} y2={h.y - 6} stroke={RED} strokeWidth="1.4" strokeDasharray="5 4" strokeDashoffset={-t * 26} opacity={0.85 * seg(t, 6.5, 6.9) * (1 - seg(t, 8.3, 8.8))} />
            ))}
          </>
        )}
        {t > 5.0 && (
          <>
            {helpers.map((h, i) => (
              <Person key={i} x={h.x} y={h.y} t={t + i} {...CREW[i === 2 ? 3 : i]} s={2} walk={h.walk} flip={h.flip} holding={t > 6.4 && t < 6.9 ? "phone" : null} arm={t > 6.4 && t < 6.9 ? 0.8 : 0} face={t > 8.7 ? "smile" : "flat"} />
            ))}
            <Person x={HURT[0]} y={HURT[1]} t={t} {...CREW[2]} s={2} face={t > 8.7 ? "smile" : "sad"} sweat={t < 8.6} holding={t < 7 ? "phone" : null} arm={t < 7 ? 0.8 : 0} />
          </>
        )}
      </World>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(5,5,9,0) 45%, rgba(5,5,9,0.88) 76%)" }} />
      <Header label="OFFLINE MAP · SOS · EN / RO" n={11} />

      {/* the signal dropping out */}
      <div style={{ position: "absolute", left: 70, top: 128, display: "flex", alignItems: "flex-end", gap: 20, zIndex: 20, opacity: 1 - seg(t, 5.0, 5.4) }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8, padding: "16px 20px", borderRadius: 20, background: "rgba(13,13,19,0.94)" }}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} style={{ width: 18, height: 22 + i * 18, borderRadius: 5, background: i < bars ? "#f4f4f6" : "#3a3a44" }} />
          ))}
        </div>
        <Tag t={t} at={0.9} bg={RED} color="#fff" style={{ fontSize: 40, padding: "12px 26px" }}>
          No signal
        </Tag>
      </div>
      <div style={{ position: "absolute", left: 70, top: 262, zIndex: 20, opacity: 1 - seg(t, 5.2, 5.6) }}>
        <div>
          <Tag t={t} at={3.4} bg={CYAN} style={{ fontSize: 30, marginBottom: 10 }}>
            4 water points
          </Tag>
        </div>
        <Tag t={t} at={4.2} bg={RED} color="#fff" style={{ fontSize: 30 }}>
          3 medical tents
        </Tag>
      </div>
      <Bubble x={hx} y={hy} p={seg(t, 6.5, 6.8, outBack) * (1 - seg(t, 8.5, 8.9))} tone={RED} color="#fff" size={34}>
        SOS · Ioana is here
      </Bubble>

      <Phone x={1545} y={560} scale={1.08} glow={sent && t < 8.9 ? "rgba(255,90,60,0.5)" : undefined}>
        <HomeScreen
          state={helping ? "low_health" : "idle"}
          health={helping ? 48 : 80}
          status={helping ? "Ioana needs the crew" : ro ? "Hidratat și fresh fr" : "Thriving & hydrated fr"}
          chip={sent && t < 8.9 ? "✓ Sent to your crew" : t < 5.5 ? "offline" : ro ? "Gașca e împreună" : "Squad's together"}
          chipTone={sent && t < 8.9 ? RED : t < 5.5 ? "#a3a3ad" : "#3dff8f"}
          press={t > 5.6 && t < 6.7 ? { id: "sos", p: hold } : null}
          toast={sent && t < 8.9 ? { title: "Ioana · SOS", body: "Location sent to the whole crew.", p: seg(t, 6.4, 6.8) * (1 - seg(t, 8.5, 8.9)), tone: RED } : null}
        />
      </Phone>
      {t > 5.5 && t < 6.8 && (
        <div style={{ position: "absolute", left: 1545 - 159 - 34, top: 560 + 78 - 34, width: 68, height: 68, borderRadius: 34, border: `6px solid ${RED}`, background: "rgba(255,90,60,0.25)", transform: `scale(${1.5 - 0.5 * seg(t, 5.5, 5.8)})`, opacity: seg(t, 5.5, 5.7) * (1 - seg(t, 6.5, 6.8)), zIndex: 40 }} />
      )}

      {/* two languages */}
      {t > 9.0 && (
        <div style={{ position: "absolute", left: 70, top: 128, zIndex: 22 }}>
          <div style={{ display: "inline-flex", padding: 8, borderRadius: 60, background: "rgba(13,13,19,0.96)", border: "2px solid rgba(255,255,255,0.14)", transform: `scale(${seg(t, 9.0, 9.4, outBack)})`, transformOrigin: "0 50%" }}>
            {["EN", "RO"].map((l, i) => (
              <div key={l} style={{ fontSize: 46, fontWeight: 900, padding: "10px 40px", borderRadius: 50, background: (i === 1) === ro ? NEON : "transparent", color: (i === 1) === ro ? "#050509" : "#a3a3ad" }}>
                {l}
              </div>
            ))}
          </div>
          {PAIRS.map(([en, roText], i) => (
            <div key={i} style={{ marginTop: 16, fontSize: 44, fontWeight: 900, padding: "12px 26px", borderRadius: 22, background: "rgba(13,13,19,0.94)", width: "fit-content", opacity: seg(t, 9.3 + i * 0.12, 9.6 + i * 0.12), borderLeft: `8px solid ${NEON}` }}>
              {ro ? roText : en}
            </div>
          ))}
        </div>
      )}

      <Caption t={t} at={2.1} out={5.2}>
        The map <span style={{ color: NEON }}>still opens</span>
      </Caption>
      <Caption t={t} at={5.9} out={8.7}>
        Hold SOS:
        <br />
        <span style={{ color: RED }}>your crew gets your location</span>
      </Caption>
      <Caption t={t} at={9.1}>
        English <span style={{ color: NEON }}>and</span> Romanian
      </Caption>
    </div>
  );
}
