import type { CSSProperties, ReactNode } from "react";
import { AstroRig } from "../../src/astro/AstroRig";
import { AstroStage } from "../../src/astro/AstroStage";
import type { ShellyActionAnimation, ShellyBaseState, WardrobeSelection } from "../../src/shelly/types";
import { clamp01, seeded } from "./lib";

export const PW = 390;
export const PH = 844;

const MINT = "#3dff8f";
const CARD = "#0d0d13";
const HAIR = "rgba(0,255,0,0.22)";

type PhoneProps = {
  /** Centre of the phone on the film, in film pixels. */
  x: number;
  y: number;
  /** 1 = 390 x 844 film pixels. */
  scale?: number;
  rot?: number;
  opacity?: number;
  glow?: string;
  children?: ReactNode;
  /** Drawn above the screen, in phone pixels (a finger tap, a scan beam). */
  over?: ReactNode;
};

/** A phone frame. The screen inside is always laid out at 390 x 844. */
export function Phone({ x, y, scale = 1, rot = 0, opacity = 1, glow = "rgba(0,255,0,0.25)", children, over }: PhoneProps) {
  return (
    <div
      style={{
        position: "absolute",
        left: x - PW / 2,
        top: y - PH / 2,
        width: PW,
        height: PH,
        transform: `scale(${scale}) rotate(${rot}deg)`,
        opacity,
        borderRadius: 58,
        padding: 0,
        boxShadow: `0 0 0 10px #15151c, 0 0 0 12px #2a2a35, 0 30px 90px rgba(0,0,0,0.7), 0 0 70px ${glow}`,
        background: "#050509",
      }}
    >
      <div style={{ position: "absolute", inset: 0, borderRadius: 48, overflow: "hidden", background: "#050509", color: "#f5f5f7" }}>
        {children}
      </div>
      {over}
    </div>
  );
}

const pill = (bg: string, color: string): CSSProperties => ({
  background: bg,
  color,
  borderRadius: 999,
  padding: "7px 14px",
  fontWeight: 800,
  fontSize: 15,
  whiteSpace: "nowrap",
});

function TabBar({ active }: { active: "home" | "map" | "crew" | "band" }) {
  const tabs: [string, string][] = [
    ["home", "Home"],
    ["map", "Map"],
    ["crew", "My crew"],
    ["band", "Wristband"],
    ["set", "Settings"],
  ];
  return (
    <div
      style={{
        position: "absolute",
        left: 14,
        right: 14,
        bottom: 14,
        height: 78,
        borderRadius: 40,
        background: "rgba(13,13,19,0.96)",
        border: "1px solid rgba(255,255,255,0.12)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-around",
        padding: "0 6px",
      }}
    >
      {tabs.map(([id, label]) => (
        <div
          key={id}
          style={{
            width: 66,
            height: 62,
            borderRadius: 31,
            background: id === active ? "rgba(255,255,255,0.08)" : "transparent",
            color: id === active ? "#00ff00" : "#c9c9d1",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            fontSize: 11.5,
            fontWeight: 800,
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {id === "home" && (
              <>
                <circle cx="12" cy="12" r="5" />
                <ellipse cx="12" cy="12" rx="11" ry="3.6" transform="rotate(-18 12 12)" />
              </>
            )}
            {id === "map" && <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" />}
            {id === "crew" && (
              <>
                <circle cx="9" cy="8" r="3.2" />
                <path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.5c2 .8 3.3 2.8 3.3 5.5" />
              </>
            )}
            {id === "band" && <path d="M4 8h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 8v8M8 12h.01M16 12h.01" />}
            {id === "set" && <path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0M14 5v4M8 10v4M16 15v4" />}
          </svg>
          {label}
        </div>
      ))}
    </div>
  );
}

export type Toast = { title: string; body: string; p: number; tone?: string };

/** A notification sliding down from the top of the phone. `p` runs 0 (hidden) to 1 (shown). */
export function ToastCard({ toast, top = 54 }: { toast: Toast; top?: number }) {
  const p = clamp01(toast.p);
  return (
    <div
      style={{
        position: "absolute",
        left: 14,
        right: 14,
        top: top - (1 - p) * 140,
        opacity: p,
        padding: "13px 16px",
        borderRadius: 22,
        background: "rgba(20,20,27,0.97)",
        border: `1.5px solid ${toast.tone ?? "#00ff00"}`,
        boxShadow: `0 10px 40px rgba(0,0,0,0.6), 0 0 22px ${toast.tone ?? "#00ff00"}55`,
        zIndex: 20,
      }}
    >
      <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.2, color: toast.tone ?? "#00ff00", textTransform: "uppercase" }}>{toast.title}</div>
      <div style={{ fontSize: 16.5, fontWeight: 700, lineHeight: 1.25, marginTop: 3 }}>{toast.body}</div>
    </div>
  );
}

export type HomeProps = {
  state: ShellyBaseState;
  action?: ShellyActionAnimation | null;
  wardrobe?: WardrobeSelection;
  /** 0 to 100. */
  health: number;
  status: string;
  /** The small green chip under the bar ("Squad's together"). */
  chip: string;
  chipTone?: string;
  clock?: string;
  toast?: Toast | null;
  /** Which alert button is being pressed, and how far (0 to 1). */
  press?: { id: "sos" | "water" | "stage" | "meet"; p: number } | null;
  /** Extra chip over the stage: the energy boost countdown. */
  badge?: { text: string; tone: string; p: number } | null;
  crewLine?: string;
};

/** The app's Home screen, with the real stage and astronaut. */
export function HomeScreen({ state, action = null, wardrobe, health, status, chip, chipTone = MINT, clock = "14:32", toast, press, badge, crewLine = "Crew today: 41,072 steps · 8.0 L water" }: HomeProps) {
  const alerts: ["sos" | "water" | "stage" | "meet", string][] = [
    ["sos", "HOLD SOS"],
    ["water", "WATER"],
    ["stage", "ON STAGE"],
    ["meet", "MEET UP"],
  ];
  const h = Math.round(health);
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px 8px" }}>
        <div style={{ ...pill("transparent", "#f5f5f7"), border: `1px solid ${HAIR}`, padding: "6px 12px" }}>{clock}</div>
        <div style={{ display: "flex", gap: 6 }}>
          <div style={pill(MINT, "#050509")}>{h}%</div>
          <div style={pill(MINT, "#050509")}>{h}/50%</div>
        </div>
      </div>
      <div style={{ position: "relative", height: 400, display: "flex" }}>
        <AstroStage state={state} action={action} wardrobe={wardrobe} fill />
        {badge && badge.p > 0 && (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: 14,
              transform: `translateX(-50%) scale(${0.6 + 0.4 * clamp01(badge.p)})`,
              opacity: clamp01(badge.p),
              ...pill(badge.tone, "#050509"),
              fontSize: 17,
              boxShadow: `0 0 26px ${badge.tone}`,
              zIndex: 6,
            }}
          >
            {badge.text}
          </div>
        )}
      </div>
      <div style={{ display: "flex", gap: 6, margin: "8px 12px 0", padding: 5, borderRadius: 30, background: "#14141b" }}>
        {alerts.map(([id, label]) => {
          const p = press?.id === id ? press.p : 0;
          const sos = id === "sos";
          return (
            <div
              key={id}
              style={{
                flex: 1,
                height: 46,
                borderRadius: 24,
                background: sos ? "#ff4d6a" : p > 0 ? "#00ff00" : "#1c1c24",
                color: !sos && p > 0 ? "#050509" : "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 11.5,
                fontWeight: 900,
                letterSpacing: 0.4,
                transform: `scale(${1 - 0.08 * Math.sin(Math.PI * clamp01(p))})`,
                boxShadow: p > 0 ? `0 0 ${30 * p}px ${sos ? "#ff4d6a" : "#00ff00"}` : "none",
              }}
            >
              {label}
            </div>
          );
        })}
      </div>
      <div style={{ margin: "10px 12px 0", padding: "14px 16px", borderRadius: 26, background: CARD, border: `1px solid ${HAIR}` }}>
        <div style={{ fontSize: 18, fontWeight: 800 }}>{status}</div>
        <div style={{ position: "relative", height: 13, borderRadius: 7, background: "#1c1c24", marginTop: 10, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${health}%`, borderRadius: 7, background: health < 40 ? "#ff5a3c" : health < 60 ? "#ffe600" : MINT }} />
          <div style={{ position: "absolute", left: "60%", top: 0, bottom: 0, width: 2, background: "#fff" }} />
        </div>
        <div style={{ fontSize: 13, color: "#a3a3ad", marginTop: 8 }}>
          Shelly Health: <b style={{ color: "#fff" }}>{h}%</b> · Shelly can't die
        </div>
        <div style={{ display: "inline-block", ...pill(chipTone, "#050509"), fontSize: 13.5, padding: "5px 12px", marginTop: 8 }}>{chip}</div>
        <div style={{ fontSize: 13, color: "#a3a3ad", marginTop: 7 }}>{crewLine}</div>
      </div>
      <TabBar active="home" />
      {toast && <ToastCard toast={toast} />}
    </div>
  );
}

export type Purchase = { name: string; price: string; who: string; tone: string; p: number };

/** The Wristband screen: today's totals and purchases landing as the band is tapped. */
export function WristbandScreen({ water, energy, food, rows }: { water: string; energy: string; food: string; rows: Purchase[] }) {
  const tile = (label: string, value: string, hot = false) => (
    <div style={{ flex: 1, borderRadius: 18, background: "#1a1a22", padding: "14px 8px", textAlign: "center", border: hot ? "1.5px solid #00ff00" : "1.5px solid transparent", boxShadow: hot ? "0 0 22px rgba(0,255,0,0.4)" : "none" }}>
      <div style={{ fontSize: 13, color: "#a3a3ad" }}>{label}</div>
      <div style={{ fontSize: 21, fontWeight: 900, marginTop: 3 }}>{value}</div>
    </div>
  );
  return (
    <div style={{ position: "absolute", inset: 0, padding: "22px 14px" }}>
      <div style={{ borderRadius: 20, background: "rgba(255,230,0,0.14)", color: "#ffe600", fontWeight: 800, fontSize: 12.5, padding: "9px 14px" }}>
        SIMULATED DATA · fake Beach Please API, no real payments
      </div>
      <div style={{ marginTop: 14, borderRadius: 28, border: `1px solid ${HAIR}`, background: CARD, padding: 16 }}>
        <div style={{ fontSize: 17, fontWeight: 900 }}>TODAY (SINCE 08:00)</div>
        <div style={{ fontSize: 12.5, color: "#a3a3ad", marginTop: 4 }}>Whole crew, added up · 4 wristbands</div>
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          {tile("Water", water, rows.some((r) => r.tone === "#19e3ff" && r.p > 0 && r.p < 1))}
          {tile("Food", food)}
          {tile("Energy drinks", energy, rows.some((r) => r.tone === "#ffe600" && r.p > 0 && r.p < 1))}
        </div>
      </div>
      <div style={{ marginTop: 14, fontSize: 15, fontWeight: 900, letterSpacing: 0.6 }}>LATEST PURCHASES</div>
      <div style={{ position: "relative", marginTop: 8 }}>
        {rows.map((r, i) => {
          const p = clamp01(r.p);
          const above = rows.slice(i + 1).reduce((n, o) => n + clamp01(o.p), 0);
          return (
            <div
              key={r.name + i}
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: above * 76,
                opacity: p,
                transform: `translateX(${(1 - p) * 120}px) scale(${0.9 + 0.1 * p})`,
                height: 66,
                borderRadius: 20,
                background: "#14141b",
                border: `1.5px solid ${r.tone}`,
                boxShadow: `0 0 ${18 * (1 - Math.abs(p - 0.5) * 2) + 4}px ${r.tone}66`,
                display: "flex",
                alignItems: "center",
                padding: "0 16px",
                gap: 12,
              }}
            >
              <div style={{ width: 12, height: 12, borderRadius: 6, background: r.tone }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 16.5, fontWeight: 800 }}>{r.name}</div>
                <div style={{ fontSize: 12.5, color: "#a3a3ad" }}>{r.who} · wristband · just now</div>
              </div>
              <div style={{ fontSize: 15.5, fontWeight: 800, color: "#a3a3ad" }}>{r.price}</div>
            </div>
          );
        })}
      </div>
      <TabBar active="band" />
    </div>
  );
}

/** A made-up QR code: the right look, no real payload. */
function FakeQr({ size }: { size: number }) {
  const n = 25;
  const r = seeded(41);
  const cells: [number, number][] = [];
  const finder = (x: number, y: number) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!finder(x, y) && r() > 0.52) cells.push([x, y]);
  const eye = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width="7" height="7" rx="1.6" fill="#050509" />
      <rect x={x + 1} y={y + 1} width="5" height="5" rx="1" fill="#fff" />
      <rect x={x + 2} y={y + 2} width="3" height="3" rx="0.7" fill="#050509" />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox={`-1.5 -1.5 ${n + 3} ${n + 3}`}>
      <rect x="-1.5" y="-1.5" width={n + 3} height={n + 3} rx="2.4" fill="#fff" />
      {cells.map(([x, y]) => (
        <rect key={`${x}.${y}`} x={x} y={y} width="1" height="1" fill="#050509" />
      ))}
      {eye(0, 0)}
      {eye(n - 7, 0)}
      {eye(0, n - 7)}
    </svg>
  );
}

/** The invite screen: a crew code and its QR. */
export function JoinScreen({ joined }: { joined: number }) {
  return (
    <div style={{ position: "absolute", inset: 0, padding: "56px 22px", textAlign: "center" }}>
      <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: 2.5, color: "#00ff00" }}>INVITE YOUR CREW</div>
      <div style={{ fontSize: 31, fontWeight: 900, marginTop: 6 }}>THE SUNBURNT 4</div>
      <div style={{ marginTop: 22, display: "inline-block", padding: 12, borderRadius: 26, border: "2px solid #00ff00", boxShadow: "0 0 40px rgba(0,255,0,0.35)" }}>
        <FakeQr size={250} />
      </div>
      <div style={{ marginTop: 18, fontSize: 13, color: "#a3a3ad" }}>or type the code</div>
      <div style={{ fontSize: 38, fontWeight: 900, letterSpacing: 8, color: "#00ff00" }}>BP-7K2Q</div>
      <div style={{ marginTop: 18, display: "flex", justifyContent: "center", gap: 8 }}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div key={i} style={{ width: 30, height: 30, borderRadius: 15, background: i < joined ? "#00ff00" : "#1c1c24", border: "1.5px solid rgba(0,255,0,0.4)", boxShadow: i < joined ? "0 0 14px #00ff00" : "none" }} />
        ))}
      </div>
      <div style={{ marginTop: 10, fontSize: 15, fontWeight: 800 }}>{joined} of 8 joined</div>
    </div>
  );
}

/** A small phone screen that only shows the shared astronaut (no 3D stage, so many can be on screen). */
export function ShellyScreen({ state, label, tone = "#00ff00", sub }: { state: ShellyBaseState; label: string; tone?: string; sub?: string }) {
  return (
    <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 62%, #0b5a16 0%, #03210a 45%, #010302 80%)" }}>
      <img src="/bplogo-text.svg" alt="" style={{ position: "absolute", left: "50%", top: 120, width: 250, transform: "translateX(-50%)", opacity: 0.9 }} />
      <div style={{ position: "absolute", left: "50%", top: 250, width: 300, height: 300, transform: "translateX(-50%)", borderRadius: "50%", border: "3px solid rgba(120,255,120,0.55)", boxShadow: "0 0 40px rgba(0,255,0,0.35)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 235, display: "flex", justifyContent: "center" }}>
        <AstroRig state={state} action={null} className="astro-still" style={{ height: 400 }} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 86, textAlign: "center" }}>
        <div style={{ display: "inline-block", ...pill(tone, "#050509"), fontSize: 22, padding: "10px 22px" }}>{label}</div>
        {sub && <div style={{ marginTop: 10, fontSize: 17, fontWeight: 700, color: "#d4d4dc" }}>{sub}</div>}
      </div>
    </div>
  );
}

export type Goal = { day: number; logo: string; pct: number; prize: string; fill: number };

/** My crew: the five daily goals with their sponsors, and the story streak under them. */
export function GoalsScreen({ goals, streak }: { goals: Goal[]; streak: number }) {
  return (
    <div style={{ position: "absolute", inset: 0, padding: "30px 16px" }}>
      <div style={{ fontSize: 19, fontWeight: 900 }}>DAILY GOALS</div>
      <div style={{ fontSize: 12.5, color: "#a3a3ad", marginTop: 3, lineHeight: 1.3 }}>Keep Shelly healthy all day: if the crew's average reaches the goal, everyone wins a treat.</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12, justifyContent: "center" }}>
        {goals.map((g) => {
          const done = g.fill >= 1;
          const r = 62;
          return (
            <div key={g.day} style={{ width: g.day === 5 ? 358 : 175, height: 150, position: "relative", borderRadius: 75, background: done ? "rgba(0,255,0,0.13)" : "#14141b", border: `1.5px solid ${done ? "#00ff00" : "rgba(255,255,255,0.1)"}`, boxShadow: done ? "0 0 24px rgba(0,255,0,0.35)" : "none", textAlign: "center" }}>
              <svg width="150" height="150" viewBox="-75 -75 150 150" style={{ position: "absolute", left: "50%", top: 0, marginLeft: -75 }}>
                <circle r={r} fill="none" stroke="#00ff00" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${2 * Math.PI * r * clamp01(g.fill)} 999`} transform="rotate(-90)" opacity={g.fill > 0 ? 1 : 0} />
              </svg>
              <div style={{ position: "relative", fontSize: 13, fontWeight: 800, marginTop: 20 }}>Day {g.day}</div>
              <img src={g.logo} alt="" style={{ position: "relative", height: 44, maxWidth: 80, objectFit: "contain", marginTop: 5, background: g.logo.endsWith(".webp") ? "#fff" : "transparent", borderRadius: 4 }} />
              <div style={{ position: "relative", fontSize: done && g.prize.length > 8 ? 14.5 : 19, fontWeight: 900, marginTop: done && g.prize.length > 8 ? 5 : 2, color: done ? "#00ff00" : "#fff" }}>{done ? g.prize : `${g.pct}%`}</div>
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 12, borderRadius: 24, border: `1px solid ${HAIR}`, background: CARD, padding: "12px 14px" }}>
        <div style={{ fontSize: 15.5, fontWeight: 900 }}>Story streak: free tickets</div>
        <div style={{ display: "flex", gap: 7, marginTop: 9 }}>
          {[1, 2, 3, 4, 5].map((d) => {
            const on = clamp01(streak - (d - 1));
            return (
              <div key={d} style={{ flex: 1, height: 40, borderRadius: 14, background: on > 0 ? `rgba(255,43,214,${0.25 + 0.75 * on})` : "#1c1c24", color: on > 0.5 ? "#050509" : "#a3a3ad", fontWeight: 900, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${1 + 0.18 * Math.sin(Math.PI * on) * (on < 1 ? 1 : 0)})`, boxShadow: on > 0 ? `0 0 ${16 * on}px #ff2bd6` : "none" }}>
                DAY {d}
              </div>
            );
          })}
        </div>
      </div>
      <TabBar active="crew" />
    </div>
  );
}
