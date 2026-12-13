import type { CSSProperties, ReactNode } from "react";
import { clamp01, outBack, outCubic, seg } from "./lib";

/** Words that rise into place one after another, starting at time `at`. */
export function Words({ text, t, at, gap = 0.07, style, out }: { text: string; t: number; at: number; gap?: number; style?: CSSProperties; out?: number }) {
  const gone = out === undefined ? 0 : seg(t, out, out + 0.3);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", columnGap: "0.26em", opacity: 1 - gone, ...style }}>
      {text.split(" ").map((w, i) => {
        const p = seg(t, at + i * gap, at + i * gap + 0.45, outCubic);
        return (
          <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: "0.12em", marginBottom: "-0.12em" }}>
            <span style={{ display: "inline-block", transform: `translateY(${(1 - p) * 110}%)`, opacity: clamp01(p * 3) }}>{w}</span>
          </span>
        );
      })}
    </div>
  );
}

/** A small filled label, as on the app's chips. Pops in at `at`. */
export function Tag({ t, at, out, bg = "#00ff00", color = "#050509", style, children }: { t: number; at: number; out?: number; bg?: string; color?: string; style?: CSSProperties; children: ReactNode }) {
  const p = seg(t, at, at + 0.35, outBack) * (out === undefined ? 1 : 1 - seg(t, out, out + 0.25));
  return (
    <div
      style={{
        display: "inline-block",
        background: bg,
        color,
        fontWeight: 900,
        fontSize: 26,
        letterSpacing: 1.5,
        padding: "9px 20px",
        borderRadius: 6,
        textTransform: "uppercase",
        transform: `scale(${p})`,
        transformOrigin: "0 50%",
        opacity: clamp01(p * 2),
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** Text that fades and slides up at `at`. */
export function Rise({ t, at, out, dy = 30, style, children }: { t: number; at: number; out?: number; dy?: number; style?: CSSProperties; children: ReactNode }) {
  const p = seg(t, at, at + 0.5);
  const gone = out === undefined ? 0 : seg(t, out, out + 0.3);
  return <div style={{ opacity: p * (1 - gone), transform: `translateY(${(1 - p) * dy}px)`, ...style }}>{children}</div>;
}

/** The header strip that runs along the top of every scene. */
export function Header({ label, n }: { label: string; n: number }) {
  return (
    <div style={{ position: "absolute", left: 70, right: 70, top: 44, display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 20, fontWeight: 900, letterSpacing: 1.5, color: "#f4f4f6", borderBottom: "2px solid rgba(0,255,0,0.22)", paddingBottom: 14, zIndex: 30 }}>
      <div style={{ position: "absolute", left: -70, right: -70, top: -44, height: 150, background: "linear-gradient(180deg, rgba(5,5,9,0.92), rgba(5,5,9,0))", zIndex: -1 }} />
      <span>SHELLY / BEACH, PLEASE!</span>
      <span style={{ color: "#a3a3ad" }}>
        {label} <span style={{ color: "#00ff00", marginLeft: 18 }}>{String(n).padStart(2, "0")}</span>
      </span>
    </div>
  );
}

/** A line under the picture saying what is being shown. */
export function Caption({ t, at, out, children, style }: { t: number; at: number; out?: number; children: ReactNode; style?: CSSProperties }) {
  const p = seg(t, at, at + 0.4) * (out === undefined ? 1 : 1 - seg(t, out, out + 0.3));
  return (
    <div style={{ position: "absolute", left: 70, bottom: 64, fontSize: 60, fontWeight: 900, lineHeight: 1.02, letterSpacing: -1, textTransform: "uppercase", opacity: p, transform: `translateY(${(1 - p) * 26}px)`, textShadow: "0 4px 30px #000, 0 0 60px #000", zIndex: 25, maxWidth: 1100, ...style }}>
      {children}
    </div>
  );
}
