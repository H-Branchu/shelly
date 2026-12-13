import { useLayoutEffect, useMemo, useRef } from "react";
import { H, NEON, PINK, SOFT, W, inCubic, outBack, outExpo, seeded, seg, tween } from "../lib";
import { Header, Rise, Tag, Words } from "../ui";

/** 3,000 fans walk away, and the ticket money goes with them. */
export function S02({ t }: { t: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const fans = useMemo(() => {
    const r = seeded(29);
    const colors = ["#ff2bd6", "#19e3ff", "#ffe600", "#8b5cff", "#3dff8f", "#f4f4f6"];
    // 3,000 dots in a 75 x 40 block
    return Array.from({ length: 3000 }, (_, i) => ({
      x: 1010 + (i % 75) * 11 + (r() - 0.5) * 5,
      y: 330 + Math.floor(i / 75) * 11 + (r() - 0.5) * 5,
      c: colors[Math.floor(r() * colors.length)],
      d: r(),
    }));
  }, []);

  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    for (const f of fans) {
      const born = seg(t, 2.8 + f.d * 0.7, 3.2 + f.d * 0.7, outBack);
      if (born <= 0) continue;
      // each one leaves to the right, in its own time
      const leave = seg(t, 3.9 + f.d * 1.4, 5.7 + f.d * 1.4, inCubic);
      const x = f.x + leave * 1100;
      if (x > W + 10) continue;
      ctx.globalAlpha = 1 - leave * 0.6;
      ctx.fillStyle = leave > 0.02 ? "#5a5a66" : f.c;
      ctx.beginPath();
      ctx.arc(x, f.y + Math.sin(t * 9 + f.d * 40) * leave * 3, 3.6 * born, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }, [t, fans]);

  const euros = tween(t, 5.6, 7.4, 0, 567, outExpo);
  const slam = seg(t, 5.6, 6.1, outBack);
  return (
    <div style={{ position: "absolute", inset: 0, background: "#050509" }}>
      <canvas ref={canvas} width={W} height={H} style={{ position: "absolute", inset: 0 }} />
      <Header label="THE PRICE OF A BAD DAY" n={2} />
      <div style={{ position: "absolute", left: 70, top: 150, width: 900 }}>
        <Tag t={t} at={0.2} bg={PINK}>Next year / what's at stake</Tag>
        <Words t={t} at={0.6} text="A bad day costs more than a day." style={{ fontSize: 76, fontWeight: 900, lineHeight: 1.02, marginTop: 30, textTransform: "uppercase" }} />
        <Rise t={t} at={3.0} style={{ fontSize: 44, fontWeight: 800, marginTop: 34 }}>
          If just <span style={{ color: NEON }}>3,000 fans</span> don't come back…
        </Rise>
        <div style={{ fontSize: 250, fontWeight: 900, color: NEON, lineHeight: 1, letterSpacing: -6, marginTop: 6, opacity: t >= 5.6 ? 1 : 0, transform: `scale(${0.5 + 0.5 * slam})`, transformOrigin: "0 60%", textShadow: "0 0 80px rgba(0,255,0,0.45)", fontVariantNumeric: "tabular-nums" }}>
          €{Math.round(euros)}K
        </div>
        <Rise t={t} at={8.0} style={{ fontSize: 50, fontWeight: 900, textTransform: "uppercase" }}>
          in ticket revenue is at risk.
        </Rise>
      </div>
      <Rise t={t} at={3.2} out={5.4} dy={0} style={{ position: "absolute", left: 1010, top: 270, fontSize: 26, fontWeight: 800, color: SOFT, letterSpacing: 1 }}>
        3,000 FANS
      </Rise>
      <Rise t={t} at={8.3} dy={0} style={{ position: "absolute", left: 70, bottom: 40, fontSize: 17, color: "#8d8d98" }}>
        3,000 × €189 General Access pass.
      </Rise>
    </div>
  );
}
