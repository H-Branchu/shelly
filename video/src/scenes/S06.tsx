import { useMemo } from "react";
import { Fly, Ripple, Stat, Sun, camera, walk } from "../bits";
import { CYAN, H, NEON, PINK, W, YELLOW, fmt, outBack, seg, tween } from "../lib";
import { CREW, Crowd, Person, makeCrowd } from "../People";
import { HomeScreen, Phone, WristbandScreen, type Purchase } from "../Phone";
import { Caption, Header } from "../ui";
import { World, toScreen } from "../World";

const BAR: [number, number] = [514.9, 442.7];

/** Real life in, Shelly out: steps, sleep, sun and the wristband all move the avatar. */
export function S06({ t }: { t: number }) {
  const crowd = useMemo(() => [...makeCrowd(21, 40, 440, 500, 80, 30), ...makeCrowd(23, 34, 520, 462, 50, 16)].sort((a, b) => a.y - b.y), []);
  // Ana walks from the plaza to the food row, and the camera follows her.
  const ana = walk(t, 0.3, 10.6, [392, 512], [509, 452]);
  const radu = walk(t, 14.6, 16.8, [470, 470], [520, 453]);
  const view = camera(t, [
    [0, 406, 500, 118],
    [3, 440, 492, 118],
    [6, 474, 476, 118],
    [10.6, 519, 446, 112],
    [12.0, 514, 444, 78],
    [22.5, 516, 446, 80],
  ]);
  const at = (p: readonly [number, number]) => toScreen(view, W, p);
  const head = at([ana.x, ana.y - 16]);

  // Wristband taps: Ana buys water, Radu buys an energy drink.
  const tap1 = 12.7;
  const tap2 = 17.3;
  const armA = seg(t, 12.1, 12.6) * (1 - seg(t, 13.4, 13.9));
  const armR = seg(t, 16.8, 17.2) * (1 - seg(t, 18.0, 18.5));
  const rows: Purchase[] = [
    { name: "Still water 500 ml", price: "12 lei", who: "Ana", tone: CYAN, p: seg(t, tap1 + 0.1, tap1 + 0.7) },
    { name: "Energy drink 250 ml", price: "18 lei", who: "Radu", tone: YELLOW, p: seg(t, tap2 + 0.1, tap2 + 0.7) },
  ];
  // The phone shows the wristband list while a purchase lands, then cuts back to Shelly.
  const list = Math.max(seg(t, 12.4, 12.8) * (1 - seg(t, 14.3, 14.7)), seg(t, 17.0, 17.3) * (1 - seg(t, 18.1, 18.5)));
  const health = t < 14.5 ? 62 : tween(t, 14.6, 16.0, 62, 78);
  const boost = t >= 18.5 && t < 20.0;
  const crash = t >= 20.0;
  const secs = Math.max(0, 3600 - (t - 18.5) * 55);
  const px = 1545;
  const dock = (i: number): [number, number] => [1080, 250 + i * 118];
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <World view={view} width={W} height={H} dim={0.1}>
        <Crowd people={crowd} t={t} opacity={0.55} />
        {/* footprints behind her */}
        {t < 11 &&
          Array.from({ length: 14 }, (_, i) => {
            const back = walk(t - 0.25 - i * 0.28, 0.3, 10.6, [392, 512], [509, 452]);
            return <ellipse key={i} cx={back.x + (i % 2 ? 0.9 : -0.9)} cy={back.y + 0.4} rx="0.9" ry="0.5" fill={NEON} opacity={(1 - i / 14) * 0.7 * seg(t, 2.6, 3.0)} />;
          })}
        {/* the bar's card reader */}
        <g transform={`translate(${BAR[0] + 3} ${BAR[1] + 9})`} opacity={seg(t, 10.8, 11.4)}>
          <rect x="-9" y="-3.4" width="18" height="3.4" rx="0.8" fill="#2a2a35" stroke="#07090b" strokeWidth="0.35" />
          <rect x="-1.6" y="-7.6" width="3.2" height="4.4" rx="0.6" fill="#14141b" stroke={NEON} strokeWidth="0.3" />
          <circle cx="0" cy="-5.6" r="0.7" fill={t > tap1 && t < tap1 + 0.5 ? NEON : t > tap2 && t < tap2 + 0.5 ? YELLOW : "#3a3a44"} />
        </g>
        <Ripple x={BAR[0] + 3} y={BAR[1] + 3.4} t={t} at={tap1} color={CYAN} r={11} />
        <Ripple x={BAR[0] + 3} y={BAR[1] + 3.4} t={t} at={tap2} color={YELLOW} r={11} />
        {t > 14.4 && <Person x={radu.x} y={radu.y + 6} t={t} {...CREW[1]} walk={radu.walk} band arm={armR} holding={t > tap2 + 0.6 ? "can" : null} />}
        <Person x={ana.x} y={ana.y + (t > 14 ? 8 : 6)} t={t} {...CREW[0]} walk={ana.walk} band arm={Math.max(armA, t > 9.9 && t < 11.6 ? seg(t, 9.9, 10.3) * (1 - seg(t, 11.2, 11.6)) : 0)} holding={t > tap1 + 0.6 ? "bottle" : null} face={t > tap1 + 0.6 ? "smile" : "flat"} flip={t > 16} />
      </World>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(5,5,9,0) 40%, rgba(5,5,9,0.88) 74%)" }} />
      <Sun x={150} y={200} r={64} t={t} label="UV 9" opacity={seg(t, 7.0, 7.5) * (1 - seg(t, 10.2, 10.8))} />
      <Header label="RUNS ON REAL LIFE" n={6} />

      {/* the four signals fly from her into the app */}
      {t < 12.4 && (
        <div style={{ opacity: 1 - seg(t, 11.6, 12.3) }}>
          <Fly t={t} at={2.9} from={head} to={dock(0)}>
            <Stat label="STEPS" value={fmt(tween(t, 2.9, 5, 11800, 12310))} note="from your phone's health data" />
          </Fly>
          <Fly t={t} at={5.3} from={head} to={dock(1)}>
            <Stat label="SLEEP" value="6.2 h" note="estimated from screen time" tone="#8b5cff" />
          </Fly>
          <Fly t={t} at={7.1} from={[150, 200]} to={dock(2)}>
            <Stat label="UV · WEATHER" value="9 · 31°C" note="from your location" tone={YELLOW} />
          </Fly>
          <Fly t={t} at={9.9} from={head} to={dock(3)}>
            <Stat label="WRISTBAND" value="linked" note="every cashless tap" tone={CYAN} />
          </Fly>
        </div>
      )}

      <Phone x={px} y={560} scale={1.08}>
        <HomeScreen
          state={crash ? "sleepy" : boost ? "hyper" : t > 14.6 ? "idle" : "dry"}
          action={t > 14.7 && t < 16.6 ? "drink_water" : t > 18.5 && t < 19.4 ? "energy_boost" : null}
          health={health}
          status={crash ? "Caffeine crash… need a nap" : boost ? "ENERGY WINGS ON" : t > 14.6 ? "Thriving & hydrated fr" : "Parched! Buy water asap"}
          chip={crash ? "Energy crash · 15 min" : boost ? "Energy boost · 1 hour" : t > 14.6 ? "Water logged · +16 health" : "No water since 10:40"}
          chipTone={crash ? PINK : boost ? YELLOW : t > 14.6 ? "#3dff8f" : "#19e3ff"}
          badge={boost ? { text: `BOOST ${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, "0")}`, tone: YELLOW, p: seg(t, 18.5, 18.9, outBack) } : crash ? { text: "CRASH · 15 MIN", tone: PINK, p: seg(t, 20.0, 20.4, outBack) } : null}
        />
        <div style={{ position: "absolute", inset: 0, background: "#050509", opacity: list > 0 ? 1 : 0, transform: `translateX(${(1 - list) * 100}%)`, zIndex: 30 }}>
          <WristbandScreen water={t > tap1 + 0.4 ? "0.5 L" : "0 L"} food="0" energy={t > tap2 + 0.4 ? "1 drink" : "0 drinks"} rows={rows} />
        </div>
      </Phone>

      <Caption t={t} at={0.6} out={2.7}>
        Runs on what<br />
        <span style={{ color: NEON }}>you really do</span>
      </Caption>
      <Caption t={t} at={12.6} out={16.8}>
        Tap for water.<br />
        <span style={{ color: CYAN }}>Health goes up.</span>
      </Caption>
      <Caption t={t} at={17.2} out={19.8}>
        Energy drink:<br />
        <span style={{ color: YELLOW }}>wings for an hour</span>
      </Caption>
      <Caption t={t} at={20.1}>
        …and a <span style={{ color: PINK }}>crash</span> after
      </Caption>
    </div>
  );
}
