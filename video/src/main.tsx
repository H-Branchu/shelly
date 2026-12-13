import { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { flushSync } from "react-dom";
import "../../src/theme.css";
import "./film.css";
import { H, W, seg } from "./lib";
import { SCENES, TOTAL, VOICE_LEAD } from "./timeline";

declare global {
  interface Window {
    __setT?: (t: number) => void;
    __film?: { total: number; fps: number; voice: { id: string; at: number }[] };
  }
}

const params = new URLSearchParams(location.search);
const RENDER = params.has("render");

/** The whole film at time `t`. Scenes mount a little early (hidden) so the 3D stage is ready on the cut. */
function Film({ t }: { t: number }) {
  const cut = SCENES.find((s) => Math.abs(t - s.start) < 0.25 && s.start > 0);
  const p = cut ? seg(t, cut.start - 0.25, cut.start + 0.25, (x) => x) : 0;
  return (
    <>
      {SCENES.map((s) => {
        const live = t >= s.start && t < s.end;
        const warming = t >= s.start - 1.5 && t < s.start;
        if (!live && !warming && !(s.end === TOTAL && t >= TOTAL)) return null;
        return (
          <div key={s.id} style={{ position: "absolute", inset: 0, opacity: warming ? 0 : 1, zIndex: warming ? 0 : 1 }}>
            <s.Comp t={Math.min(t, s.end - 0.001) - s.start} d={s.len} />
          </div>
        );
      })}
      {cut && (
        <div
          style={{
            position: "absolute",
            top: -60,
            bottom: -60,
            left: 0,
            width: W * 1.6,
            transform: `translateX(${W * 1.1 - p * W * 2.8}px) skewX(-12deg)`,
            background: "#050509",
            borderLeft: "10px solid #00ff00",
            borderRight: "10px solid #00ff00",
            boxShadow: "0 0 60px rgba(0,255,0,0.5)",
            zIndex: 50,
          }}
        />
      )}
    </>
  );
}

function App() {
  const [t, setT] = useState(Number(params.get("t") ?? 0));
  const [playing, setPlaying] = useState(params.has("play"));
  const [, setSize] = useState(0);

  useEffect(() => {
    window.__setT = (v) => flushSync(() => setT(v));
    window.__film = { total: TOTAL, fps: 30, voice: SCENES.map((s) => ({ id: s.id, at: s.start + VOICE_LEAD })) };
    const onResize = () => setSize((n) => n + 1);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const from = performance.now() - t * 1000;
    const loop = (now: number) => {
      const next = (now - from) / 1000;
      if (next >= TOTAL) {
        setT(TOTAL);
        setPlaying(false);
        return;
      }
      setT(next);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const scale = RENDER ? 1 : Math.min(window.innerWidth / W, (window.innerHeight - 44) / H);
  const scene = SCENES.find((s) => t >= s.start && t < s.end) ?? SCENES[SCENES.length - 1];
  return (
    <>
      <div className="film" style={{ transform: `scale(${scale})` }}>
        <Film t={t} />
      </div>
      {!RENDER && (
        <div className="scrub">
          <button onClick={() => setPlaying((v) => !v)}>{playing ? "Pause" : "Play"}</button>
          <input type="range" min={0} max={TOTAL} step={1 / 30} value={t} onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} />
          <span>
            {scene.id} · {t.toFixed(1)}s / {TOTAL.toFixed(0)}s
          </span>
        </div>
      )}
    </>
  );
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(<App />);
