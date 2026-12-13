import { Figure, useShellyPicture } from "../bits";
import { CYAN, H, NEON, PINK, W, YELLOW, fmt, outBack, outCubic, seg, tween } from "../lib";
import { CREW } from "../People";
import { Header, Words } from "../ui";
import { World, lookAt } from "../World";

const COLORS = ["#ff2bd6", "#19e3ff", "#ffe600", "#8b5cff", "#3dff8f", "#ff5a3c", "#3a86ff", "#f4f4f6"];
const SPONSORS = ["kola-pop", "ridr", "ezap", "megacard", "nuvia", "old-spark"];
const CW = 96;
const CH = 152;
const TILES: { at: number; tone: string; title: string; body: string }[] = [
  { at: 8.2, tone: NEON, title: "Sponsors", body: "A place in every daily goal" },
  { at: 11.1, tone: CYAN, title: "Water and food", body: "More of it sold at the bars" },
  { at: 13.4, tone: YELLOW, title: "Next year's ticket", body: "Fans leave already thinking about it" },
];

/** The marketing case: forty tagged stories per crew, sponsors in every goal, fans thinking of next year. */
export function S10({ t }: { t: number }) {
  const shelly = useShellyPicture("idle");
  const view = lookAt(tween(t, 0, 18, 430, 470, (p) => p), 520, 620, W, H);
  const shown = Math.floor(tween(t, 3.4, 6.2, 0, 40, (p) => p));
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <World view={view} width={W} height={H} dim={0.86} />
      <Header label="WHERE THE NUMBERS GROW" n={10} />

      {/* eight friends across, five days down */}
      <div style={{ position: "absolute", left: 150, top: 128, zIndex: 10 }}>
        <div style={{ display: "flex", gap: 10, marginBottom: 4 }}>
          {COLORS.map((c, i) => {
            const p = seg(t, 2.5 + i * 0.07, 2.9 + i * 0.07, outBack);
            return (
              <div key={i} style={{ width: CW, textAlign: "center", transform: `scale(${p})`, transformOrigin: "50% 100%" }}>
                <Figure size={62} t={t + i} color={c} hair={CREW[i % 4].hair} skin={CREW[(i + 1) % 4].skin} holding="phone" arm={0.8} />
              </div>
            );
          })}
        </div>
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} style={{ display: "flex", gap: 10, marginBottom: 10, position: "relative" }}>
            <div style={{ position: "absolute", left: -92, top: CH / 2 - 14, fontSize: 20, fontWeight: 900, letterSpacing: 1.5, color: shown > row * 8 ? PINK : "#55555f" }}>DAY {row + 1}</div>
            {COLORS.map((c, col) => {
              const n = row * 8 + col;
              const born = 3.4 + (n / 40) * 2.8;
              const p = seg(t, born, born + 0.3, outBack);
              return (
                <div key={col} style={{ width: CW, height: CH, borderRadius: 12, background: p > 0 ? "#050509" : "rgba(255,255,255,0.04)", border: p > 0 ? `2px solid ${NEON}` : "2px dashed rgba(255,255,255,0.1)", boxShadow: p > 0 ? `0 0 ${14 + 20 * (1 - seg(t, born, born + 0.8))}px rgba(0,255,0,0.45)` : "none", overflow: "hidden", position: "relative" }}>
                  {p > 0 && (
                    <div style={{ position: "absolute", inset: 0, transform: `scale(${p})`, opacity: Math.min(1, p * 2) }}>
                      <div style={{ height: 5, margin: "7px 8px 0", borderRadius: 3, background: c }} />
                      <img src={shelly} alt="" style={{ width: 78, height: 78, display: "block", margin: "8px auto 0" }} />
                      <div style={{ fontSize: 9.5, fontWeight: 900, textAlign: "center", marginTop: 2 }}>SHELLY IS VIBING</div>
                      <div style={{ fontSize: 8.5, fontWeight: 800, textAlign: "center", color: NEON, marginTop: 5 }}>@beachplease</div>
                      <div style={{ fontSize: 8.5, fontWeight: 800, textAlign: "center", color: NEON }}>#BeachPlease</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* the sum */}
      <div style={{ position: "absolute", left: 1090, top: 128, width: 760, zIndex: 12 }}>
        <Words t={t} at={0.5} out={2.3} text="That's where the numbers grow." style={{ fontSize: 76, fontWeight: 900, textTransform: "uppercase", lineHeight: 1.02, position: "absolute" }} />
        <div style={{ opacity: seg(t, 2.5, 2.9), transform: `translateY(${(1 - seg(t, 2.5, 3.0, outCubic)) * 30}px)` }}>
          <div style={{ fontSize: 50, fontWeight: 900, textTransform: "uppercase", lineHeight: 1.05 }}>
            8 friends <span style={{ color: "#8a8a94" }}>×</span> 5 days
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 22, marginTop: 2 }}>
            <span style={{ fontSize: 210, fontWeight: 900, color: NEON, lineHeight: 0.95, letterSpacing: -8, textShadow: "0 0 70px rgba(0,255,0,0.45)", fontVariantNumeric: "tabular-nums" }}>{fmt(shown)}</span>
            <span style={{ fontSize: 54, fontWeight: 900, textTransform: "uppercase", lineHeight: 1 }}>
              stories
              <br />
              <span style={{ fontSize: 30, color: "#a3a3ad" }}>with the festival's tag</span>
            </span>
          </div>
        </div>
        <div style={{ marginTop: 26 }}>
          {TILES.map((tile, i) => {
            const p = seg(t, tile.at, tile.at + 0.45, outBack);
            return (
              <div key={i} style={{ marginBottom: 14, padding: "16px 26px", borderRadius: 26, background: "rgba(13,13,19,0.96)", borderLeft: `10px solid ${tile.tone}`, boxShadow: `0 0 30px ${tile.tone}33, 0 12px 36px rgba(0,0,0,0.5)`, opacity: Math.min(1, p * 1.6), transform: `translateX(${(1 - p) * 160}px)` }}>
                <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: 2.5, color: tile.tone, textTransform: "uppercase" }}>{tile.title}</div>
                <div style={{ fontSize: 38, fontWeight: 900, lineHeight: 1.1 }}>{tile.body}</div>
                {i === 0 && (
                  <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                    {SPONSORS.map((sp, k) => (
                      <div key={sp} style={{ width: 96, height: 50, borderRadius: 9, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${seg(t, tile.at + 0.3 + k * 0.08, tile.at + 0.6 + k * 0.08, outBack)})` }}>
                        <img src={`/sponsors/${sp}.webp`} alt="" style={{ maxWidth: 84, maxHeight: 40, objectFit: "contain" }} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ position: "absolute", left: 150, bottom: 22, fontSize: 17, color: "#8a8a94", fontWeight: 600, zIndex: 25 }}>Projection for one full crew. Sponsor logos are placeholders in the prototype.</div>
    </div>
  );
}
