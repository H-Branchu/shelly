import { useMemo } from "react";
import { Bubble, Sun, camera, walk } from "../bits";
import { H, W, seg } from "../lib";
import { CREW, Crowd, Person, makeCrowd } from "../People";
import { Header, Tag, Words } from "../ui";
import { World, toScreen } from "../World";

/** Three people every festival has: thirsty, sunburned, lost. Each one found on the map. */
export function S03({ t }: { t: number }) {
  const crowd = useMemo(
    () => [...makeCrowd(3, 46, 400, 470, 60, 34), ...makeCrowd(5, 46, 515, 612, 60, 32), ...makeCrowd(7, 60, 335, 606, 62, 34)].sort((a, b) => a.y - b.y),
    [],
  );
  const view = camera(t, [
    [0, 430, 530, 430],
    [1.9, 430, 530, 400],
    [2.7, 398, 463, 92],
    [4.3, 400, 463, 86],
    [5.0, 518, 604, 92],
    [6.6, 520, 604, 86],
    [7.3, 348, 596, 120],
    [10.5, 352, 596, 112],
  ]);
  const lost = walk(t, 7.3, 9.9, [338, 602], [378, 590]);
  const at = (p: readonly [number, number]) => toScreen(view, W, p);
  const [lx, ly] = at([lost.x, lost.y - 15]);
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <World view={view} width={W} height={H} dim={0.08}>
        <Crowd people={crowd} t={t} />
        {/* the one who forgot to drink water */}
        <Person x={398} y={470} t={t} {...CREW[1]} face="hot" sweat holding="empty" arm={0.5 + 0.2 * Math.sin(t * 2)} />
        {/* the one who was sunburned by noon */}
        <Person x={518} y={611} t={t} {...CREW[2]} face={t > 5.6 ? "sad" : "flat"} burn={seg(t, 4.8, 6.6, (p) => p)} sweat={t > 5.4} />
        {/* the group, and the one who lost it */}
        <Person x={326} y={604} t={t} {...CREW[0]} flip />
        <Person x={333} y={600} t={t + 1} {...CREW[3]} />
        <Person x={341} y={606} t={t + 2} color="#3dff8f" hair="#0d0d13" skin="#d9a273" flip />
        <Person x={lost.x} y={lost.y} t={t} color="#ff5a3c" hair="#c8922e" walk={lost.walk} face={t > 8.2 ? "sad" : "flat"} />
      </World>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 45%, rgba(5,5,9,0) 40%, rgba(5,5,9,0.7) 100%)" }} />
      <Sun x={W - 210} y={210} r={86} t={t} label="12:00" opacity={seg(t, 0.2, 0.8)} />
      <Header label="EVERY FESTIVAL HAS THEM" n={3} />
      <Words t={t} at={0.5} out={2.1} text="Every festival has them." style={{ position: "absolute", left: 70, top: 420, fontSize: 130, fontWeight: 900, textTransform: "uppercase", lineHeight: 1, textShadow: "0 6px 50px #000, 0 0 90px #000", zIndex: 20, maxWidth: 1500 }} />
      <div style={{ position: "absolute", left: 70, bottom: 70, zIndex: 20 }}>
        <Tag t={t} at={2.7} out={4.6} bg="#19e3ff" style={{ fontSize: 46, padding: "14px 30px", position: "absolute", bottom: 0 }}>Forgot to drink water</Tag>
        <Tag t={t} at={5.0} out={6.9} bg="#ff5a3c" style={{ fontSize: 46, padding: "14px 30px", position: "absolute", bottom: 0 }}>Sunburned by noon</Tag>
        <Tag t={t} at={7.3} bg="#ff2bd6" style={{ fontSize: 46, padding: "14px 30px", position: "absolute", bottom: 0 }}>Lost the group</Tag>
      </div>
      <Bubble x={lx} y={ly} p={seg(t, 8.3, 8.6)} size={44}>?</Bubble>
    </div>
  );
}
