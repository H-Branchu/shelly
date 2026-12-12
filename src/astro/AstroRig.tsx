import type { ShellyActionAnimation, ShellyBaseState } from "../shelly/types";

/** What the visor shows for each state: its colour and a short readout. */
const HUD: Record<ShellyBaseState, { tint: string; text: string }> = {
  idle: { tint: "#39ff14", text: "ALL SYSTEMS GO" },
  hyper: { tint: "#c6ff00", text: "OVERDRIVE" },
  sunburnt: { tint: "#ff7a1a", text: "UV ALERT" },
  dry: { tint: "#ffc21a", text: "H2O LOW" },
  sleepy: { tint: "#3d8f5a", text: "LOW POWER" },
  sad: { tint: "#3aa0ff", text: "CREW SIGNAL LOST" },
  fat: { tint: "#8dff6a", text: "FUEL TANK FULL" },
  drunk: { tint: "#c45cff", text: "GYRO UNSTABLE" },
  low_health: { tint: "#ff2e45", text: "CRITICAL" },
};

type Props = {
  state: ShellyBaseState;
  action: ShellyActionAnimation | null;
  size: number;
};

export function AstroRig({ state, action, size }: Props) {
  const { tint, text } = HUD[state];
  return (
    <svg
      className={`astro astro-${state}${action ? " astro-action" : ""}`}
      width={size}
      height={Math.round((size * 330) / 240)}
      viewBox="0 0 240 330"
      role="img"
      aria-label={`Shelly the astronaut: ${text.toLowerCase()}`}
      style={{ "--tint": tint } as React.CSSProperties}
    >
      <defs>
        <linearGradient id="as-suit" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8d949c" />
          <stop offset="0.35" stopColor="#eef1f4" />
          <stop offset="0.7" stopColor="#c3c9d0" />
          <stop offset="1" stopColor="#5d646c" />
        </linearGradient>
        <linearGradient id="as-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a3f46" />
          <stop offset="1" stopColor="#0c0e11" />
        </linearGradient>
        <radialGradient id="as-helmet" cx="0.35" cy="0.25" r="0.85">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#cfd5db" />
          <stop offset="1" stopColor="#4b525a" />
        </radialGradient>
        <linearGradient id="as-visor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1b2420" />
          <stop offset="0.5" stopColor="#030504" />
          <stop offset="1" stopColor="#10301c" />
        </linearGradient>
        <clipPath id="as-visor-clip">
          <path d="M76 74C76 46 95 34 120 34s44 12 44 40c0 26-19 39-44 39S76 100 76 74z" />
        </clipPath>
      </defs>

      {/* light pad under the boots */}
      <ellipse cx="120" cy="314" rx="78" ry="11" fill="var(--tint)" opacity="0.14" />
      <ellipse className="astro-pad" cx="120" cy="314" rx="66" ry="8" fill="none" stroke="var(--tint)" strokeWidth="1.5" />

      <g className="astro-body">
        {/* thrusters, only in overdrive */}
        {state === "hyper" && (
          <g className="astro-jets" fill="var(--tint)">
            <path d="M66 204q8 42 4 62-14-28-14-60z" />
            <path d="M174 204q-8 42-4 62 14-28 14-60z" />
          </g>
        )}

        {/* backpack */}
        <rect x="58" y="112" width="124" height="96" rx="20" fill="url(#as-dark)" stroke="#6b737c" strokeWidth="1.5" />
        <g stroke="#59616a" strokeWidth="3" strokeLinecap="round">
          <path d="M66 140h12M66 150h12M66 160h12M162 140h12M162 150h12M162 160h12" />
        </g>
        <path d="M170 114l14-52" stroke="#9aa2ab" strokeWidth="2.5" strokeLinecap="round" />
        <circle className="astro-blink" cx="184" cy="60" r="4" fill="var(--tint)" />

        {/* legs and boots */}
        {[1, -1].map((side) => (
          <g key={side} transform={side === 1 ? undefined : "translate(240 0) scale(-1 1)"}>
            <path d="M88 204h31l-3 40-4 42H86l-1-42z" fill="url(#as-suit)" stroke="#20242a" strokeWidth="1.5" />
            <path d="M92 214l6 24-7 22" fill="none" stroke="#7d848d" strokeWidth="1.2" />
            <rect x="86" y="240" width="29" height="17" rx="7" fill="url(#as-dark)" stroke="#6b737c" />
            <path d="M94 248h13" stroke="var(--tint)" strokeWidth="2" strokeLinecap="round" />
            <path d="M84 280h31v17q0 6-6 7l-30 2q-13 0-12-10 1-8 17-16z" fill="url(#as-suit)" stroke="#20242a" strokeWidth="1.5" />
            <path d="M68 298q22 4 47-3v9q-20 7-44 4-5-2-3-10z" fill="#111418" />
            <path d="M71 306q20 3 42-3" fill="none" stroke="var(--tint)" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M88 284l19 2M86 290l20 1" stroke="#30353c" strokeWidth="2" strokeLinecap="round" />
          </g>
        ))}

        {/* left arm, relaxed */}
        <path d="M84 120q-24 6-30 34l-9 44 24 6 12-40 10-20z" fill="url(#as-suit)" stroke="#20242a" strokeWidth="1.5" />
        <path d="M50 172l23 6" stroke="#15181c" strokeWidth="7" />
        <path d="M51 173l21 5" stroke="var(--tint)" strokeWidth="1.5" />
        <path d="M45 196l25 6-2 14q-3 12-15 10t-11-13z" fill="url(#as-dark)" stroke="#6b737c" />
        <path d="M51 224l2-9M58 226l2-10" stroke="#6b737c" strokeWidth="1.2" />

        {/* torso */}
        <path d="M82 116q38-16 76 0l-4 62-2 32q-32 10-64 0l-2-32z" fill="url(#as-suit)" stroke="#20242a" strokeWidth="1.5" />
        <path d="M95 116l9 92M145 116l-9 92" stroke="#15181c" strokeWidth="7" fill="none" />
        <path d="M95 116l9 92M145 116l-9 92" stroke="var(--tint)" strokeWidth="1" strokeDasharray="4 5" fill="none" />
        <rect x="103" y="148" width="34" height="34" rx="6" fill="url(#as-dark)" stroke="#6b737c" />
        <path className="astro-wave" d="M107 160h5l3-6 5 12 4-9 3 3h7" fill="none" stroke="var(--tint)" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="110" cy="174" r="2.6" fill="var(--tint)" />
        <circle cx="120" cy="174" r="2.6" fill="#e8ecef" />
        <circle cx="130" cy="174" r="2.6" fill="#ff2e45" />
        <rect x="88" y="196" width="64" height="14" rx="4" fill="url(#as-dark)" />
        <rect x="112" y="197" width="16" height="12" rx="2" fill="none" stroke="#c9a94b" strokeWidth="2" />
        <text x="142" y="140" textAnchor="middle" fontSize="11" fontWeight="800" fill="#15181c">BP</text>
        {/* chain */}
        <path d="M100 118q20 36 40 0" fill="none" stroke="#d9dee4" strokeWidth="3.5" strokeDasharray="4 2.5" strokeLinecap="round" />

        {/* right arm up with the mic */}
        <path d="M156 120q28 8 34 36l4 22-24 14-6-26-12-22z" fill="url(#as-suit)" stroke="#20242a" strokeWidth="1.5" />
        <path d="M194 178l-24 14-20-34 19-13z" fill="url(#as-suit)" stroke="#20242a" strokeWidth="1.5" />
        <path d="M167 148l-18 12" stroke="#15181c" strokeWidth="7" />
        <path d="M167 148l-18 12" stroke="var(--tint)" strokeWidth="1.5" />
        <path d="M146 128l-9-14" stroke="#20242a" strokeWidth="9" strokeLinecap="round" />
        <circle cx="134" cy="110" r="9" fill="url(#as-dark)" stroke="#aab2bb" strokeWidth="1.5" />
        <path d="M128 106l12 8M127 112l9 6M133 102l8 6" stroke="#6b737c" />
        <path d="M141 122q17-4 19 10t-12 18q-12 0-13-12t6-16z" fill="url(#as-dark)" stroke="#6b737c" />
        <path d="M139 130l15-3M138 137l17-2M140 144l13-1" stroke="#6b737c" strokeWidth="1.2" />

        {/* neck ring */}
        <ellipse cx="120" cy="114" rx="34" ry="9" fill="url(#as-dark)" stroke="#aab2bb" strokeWidth="1.5" />

        {/* helmet */}
        <g className="astro-head">
          <circle cx="120" cy="72" r="54" fill="url(#as-helmet)" stroke="#20242a" strokeWidth="1.5" />
          <path d="M82 34q38-28 76 0" fill="none" stroke="#15181c" strokeWidth="6" />
          <path d="M112 18h16l-2 12h-12z" fill="#15181c" />
          <circle cx="120" cy="24" r="3" fill="var(--tint)" />
          {[68, 172].map((x) => (
            <g key={x}>
              <circle cx={x} cy="76" r="12" fill="url(#as-dark)" stroke="#aab2bb" strokeWidth="1.5" />
              <circle cx={x} cy="76" r="6" fill="none" stroke="var(--tint)" strokeWidth="2" />
            </g>
          ))}
          <path d="M76 74C76 46 95 34 120 34s44 12 44 40c0 26-19 39-44 39S76 100 76 74z" fill="url(#as-visor)" stroke="#c9a94b" strokeWidth="3" />
          <g clipPath="url(#as-visor-clip)">
            {/* the stage, reflected */}
            <g className="astro-reflect" fill="var(--tint)">
              <path d="M92 30l10 0 8 90-30 0z" opacity="0.16" />
              <path d="M142 30l6 0 30 90-18 0z" opacity="0.22" />
            </g>
            <path d="M76 98q44-12 88 0" fill="none" stroke="var(--tint)" strokeWidth="1" opacity="0.5" />
            <path d="M84 62q6-20 28-23" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.75" />
            <circle cx="86" cy="73" r="2.5" fill="#fff" opacity="0.7" />
            <text className="astro-hud" x="120" y="86" textAnchor="middle" fontSize={text.length > 13 ? 8 : 10} fontWeight="800" letterSpacing="0.6" fill="var(--tint)">
              {text}
            </text>
            <path d="M103 93h34" stroke="var(--tint)" strokeWidth="2" strokeDasharray="5 2" />
            {state === "low_health" && (
              <path d="M150 42l-14 18 6 6-15 20M136 60l-13-4M142 66l12 8" fill="none" stroke="#fff" strokeWidth="1.3" />
            )}
          </g>
        </g>
      </g>
    </svg>
  );
}
