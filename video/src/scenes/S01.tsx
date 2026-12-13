import { useMemo } from "react";
import { H, NEON, RED, SOFT, W, fmt, outBack, outExpo, seeded, seg, tween } from "../lib";
import { Header, Rise, Tag } from "../ui";
import { World, lookAt } from "../World";

/** 1,160 medical cases: the number counts up while every case lights up on the festival map. */
export function S01({ t }: { t: number }) {
  const dots = useMemo(() => {
    const r = seeded(11);
    return Array.from({ length: 1160 }, () => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r());
      return [470 + Math.cos(a) * d * 185 + (r() - 0.5) * 30, 520 + Math.sin(a) * d * 150 + (r() - 0.5) * 30, r()] as const;
    });
  }, []);
  const count = tween(t, 0.6, 2.9, 0, 1160, outExpo);
  const view = lookAt(tween(t, 0, 14, 262, 284, (p) => p), 520, tween(t, 0, 14, 860, 800, (p) => p), W, H);
  const punch = 1 + 0.06 * Math.sin(Math.PI * seg(t, 2.9, 3.3));
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <World view={view} width={W} height={H} dim={0.5}>
        {dots.map(([x, y, k], i) => {
          const born = 0.6 + (i / 1160) * 2.3;
          const p = seg(t, born, born + 0.35, outBack);
          if (p <= 0) return null;
          const pulse = 0.75 + 0.25 * Math.sin(t * 3 + k * 20);
          return <circle key={i} cx={x} cy={y} r={2.3 * p} fill={RED} opacity={pulse} />;
        })}
      </World>
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(5,5,9,0.95) 0%, rgba(5,5,9,0.75) 38%, rgba(5,5,9,0) 58%)" }} />
      <Header label="THE REAL-WORLD PROBLEM" n={1} />
      <div style={{ position: "absolute", left: 70, top: 150 }}>
        <Tag t={t} at={0.2}>Beach, Please! 2026</Tag>
        <div style={{ fontSize: 330, fontWeight: 900, color: NEON, lineHeight: 0.95, letterSpacing: -8, marginTop: 26, transform: `scale(${punch})`, transformOrigin: "0 60%", textShadow: "0 0 80px rgba(0,255,0,0.45)", fontVariantNumeric: "tabular-nums" }}>
          {fmt(count)}
        </div>
        <Rise t={t} at={3.5} style={{ fontSize: 58, fontWeight: 900, marginTop: 10 }}>
          reported medical cases
        </Rise>
        <Rise t={t} at={8.3} style={{ fontSize: 58, fontWeight: 900, color: NEON }}>
          in just five days.
        </Rise>
        <Rise t={t} at={10.2} style={{ fontSize: 36, fontWeight: 600, color: SOFT, marginTop: 26, maxWidth: 820 }}>
          And those are only the ones that needed care.
        </Rise>
      </div>
      <Rise t={t} at={1.2} dy={0} style={{ position: "absolute", left: 70, bottom: 40, fontSize: 17, color: "#8d8d98" }}>
        Sources: ISU daily reports via News.ro, ZIUA de Constanța and Radio Constanța, 9–13 July 2026.
      </Rise>
    </div>
  );
}
