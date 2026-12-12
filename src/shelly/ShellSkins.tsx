import type { ShellSkinId } from "./types";

interface ShellPartsProps {
  skin: ShellSkinId;
  fat?: boolean;
}

const OUTLINE = "#18151f";
const STROKE_W = 4.6;

/**
 * Natural, high-contrast shell palettes that fit the dark Beach Please! UI
 * without looking like pastel baby toys or neon gimmicks.
 */
export function ShellDefs() {
  return (
    <defs>
      {/* Scallop — Warm Bone / Toasted Ivory */}
      <linearGradient id="grad-scallop-top" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#f5ebe0" />
        <stop offset="55%" stopColor="#d5bdaf" />
        <stop offset="100%" stopColor="#9c7e6d" />
      </linearGradient>
      <linearGradient id="grad-scallop-bot" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#c9ae9c" />
        <stop offset="100%" stopColor="#856858" />
      </linearGradient>

      {/* Clam — Smoked Pearl / Cool Slate */}
      <radialGradient id="grad-clam-top" cx="40%" cy="28%" r="74%">
        <stop offset="0%" stopColor="#e2e8f0" />
        <stop offset="50%" stopColor="#94a3b8" />
        <stop offset="100%" stopColor="#475569" />
      </radialGradient>
      <linearGradient id="grad-clam-bot" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#7c8da4" />
        <stop offset="100%" stopColor="#334155" />
      </linearGradient>

      {/* Conch — Terracotta / Sunset Coral */}
      <linearGradient id="grad-conch-top" x1="15%" y1="0%" x2="85%" y2="100%">
        <stop offset="0%" stopColor="#f29e74" />
        <stop offset="52%" stopColor="#d96b43" />
        <stop offset="100%" stopColor="#8c3b22" />
      </linearGradient>
      <linearGradient id="grad-conch-bot" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#c45c37" />
        <stop offset="100%" stopColor="#732e19" />
      </linearGradient>

      {/* Nautilus — Burnished Bronze / Espresso */}
      <radialGradient id="grad-nautilus-top" cx="38%" cy="28%" r="75%">
        <stop offset="0%" stopColor="#e6c79c" />
        <stop offset="52%" stopColor="#b0804b" />
        <stop offset="100%" stopColor="#5c3d20" />
      </radialGradient>
      <linearGradient id="grad-nautilus-bot" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#9c6e3b" />
        <stop offset="100%" stopColor="#4d3218" />
      </linearGradient>

      {/* Cowrie — Deep Sea Jade / Petrol */}
      <radialGradient id="grad-cowrie-top" cx="36%" cy="26%" r="74%">
        <stop offset="0%" stopColor="#99d5c9" />
        <stop offset="48%" stopColor="#3d8b7d" />
        <stop offset="100%" stopColor="#1b433c" />
      </radialGradient>
      <linearGradient id="grad-cowrie-bot" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#317568" />
        <stop offset="100%" stopColor="#14332d" />
      </linearGradient>

      {/* Oyster — Charcoal Obsidian / Mother-of-Pearl */}
      <linearGradient id="grad-oyster-top" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#52525b" />
        <stop offset="50%" stopColor="#27272a" />
        <stop offset="100%" stopColor="#121215" />
      </linearGradient>
      <linearGradient id="grad-oyster-bot" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#38383f" />
        <stop offset="100%" stopColor="#121215" />
      </linearGradient>

      {/* Subtle warm nacre inner rim */}
      <linearGradient id="grad-nacre-rim" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#e2e8f0" />
        <stop offset="50%" stopColor="#fff8eb" />
        <stop offset="100%" stopColor="#cbd5e1" />
      </linearGradient>
    </defs>
  );
}

/**
 * Top half of each shell (hinges open for the pearl reveal).
 * When `fat` is true, renders a dedicated chubby/plump bulbous shell silhouette
 * that preserves each skin's signature gradient & texture without distorting strokes.
 */
export function ShellTop({ skin, fat = false }: ShellPartsProps) {
  if (fat) {
    const fatFill: Record<ShellSkinId, string> = {
      scallop: "url(#grad-scallop-top)",
      clam: "url(#grad-clam-top)",
      conch: "url(#grad-conch-top)",
      nautilus: "url(#grad-nautilus-top)",
      cowrie: "url(#grad-cowrie-top)",
      oyster: "url(#grad-oyster-top)",
    };
    const fatAccent: Record<ShellSkinId, string> = {
      scallop: "#5c0f24",
      clam: "#2e1065",
      conch: "#3b0720",
      nautilus: "#1c1208",
      cowrie: "#043326",
      oyster: "#0f172a",
    };

    return (
      <g className={`shell-part shell-${skin}-top shell-fat-top`}>
        {/* Extra-round chubby bulbous dome */}
        <path
          d="M 54 166
             C 42 126, 62 72, 114 58
             C 134 52, 148 48, 160 48
             C 172 48, 186 52, 206 58
             C 258 72, 278 126, 266 166
             Q 214 184, 160 184
             Q 106 184, 54 166 Z"
          fill={fatFill[skin]}
          stroke={OUTLINE}
          strokeWidth={STROKE_W}
          strokeLinejoin="round"
        />

        {/* Skin-specific texture on the chubby dome */}
        {skin === "scallop" && (
          <path
            d="M 104 66 Q 116 116, 124 176 M 160 52 L 160 178 M 216 66 Q 204 116, 196 176 M 74 102 Q 90 138, 98 172 M 246 102 Q 230 138, 222 172"
            fill="none"
            stroke={fatAccent[skin]}
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.5"
          />
        )}
        {skin === "clam" && (
          <path
            d="M 102 80 Q 160 62, 218 80 M 76 106 Q 160 82, 244 106"
            fill="none"
            stroke={fatAccent[skin]}
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.45"
          />
        )}
        {skin === "conch" && (
          <path
            d="M 118 72 Q 160 86, 202 72 M 84 104 Q 160 120, 236 104"
            fill="none"
            stroke={fatAccent[skin]}
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.55"
          />
        )}
        {skin === "nautilus" && (
          <path
            d="M 96 74 C 110 88, 106 106, 92 120 M 136 56 C 148 74, 142 96, 130 114 M 184 56 C 192 74, 186 96, 178 114 M 224 74 C 230 92, 222 108, 214 124"
            fill="none"
            stroke={fatAccent[skin]}
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.7"
          />
        )}
        {skin === "cowrie" && (
          <g fill={fatAccent[skin]} opacity="0.6">
            <circle cx="96" cy="94" r="9.5" />
            <circle cx="224" cy="94" r="10" />
            <circle cx="160" cy="70" r="7.5" />
            <circle cx="78" cy="126" r="6.5" />
            <circle cx="242" cy="126" r="6.5" />
          </g>
        )}
        {skin === "oyster" && (
          <path
            d="M 88 84 Q 124 70, 160 82 Q 196 70, 232 84 M 70 112 Q 114 96, 160 108 Q 206 96, 250 112"
            fill="none"
            stroke={fatAccent[skin]}
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.55"
          />
        )}

        {/* Chubby glossy highlight */}
        <path
          d="M 106 72 C 132 58, 164 56, 192 64"
          fill="none"
          stroke="#ffffff"
          strokeWidth="6.5"
          strokeLinecap="round"
          opacity="0.72"
        />
      </g>
    );
  }

  switch (skin) {
    case "scallop":
      return (
        <g className="shell-part shell-scallop-top">
          {/* Classic scallop auricles (hinge ears) */}
          <path
            d="M 64 166 L 56 148 L 80 144 Z M 256 166 L 264 148 L 240 144 Z"
            fill="#9c7e6d"
            stroke={OUTLINE}
            strokeWidth={4.2}
            strokeLinejoin="round"
          />

          {/* Clean 7-lobe natural scallop fan */}
          <path
            d="M 70 166
               C 58 144, 62 120, 78 110
               C 76 92, 92 78, 108 80
               C 114 62, 134 54, 148 62
               C 155 52, 165 52, 172 62
               C 186 54, 206 62, 212 80
               C 228 78, 244 92, 242 110
               C 258 120, 262 144, 250 166
               Q 206 178, 160 178
               Q 114 178, 70 166 Z"
            fill="url(#grad-scallop-top)"
            stroke={OUTLINE}
            strokeWidth={STROKE_W}
            strokeLinejoin="round"
          />

          {/* Sculpted shell flute troughs */}
          <path
            d="M 108 80 Q 124 124, 134 172
               M 148 62 Q 152 118, 154 175
               M 172 62 Q 168 118, 166 175
               M 212 80 Q 196 124, 186 172
               M 78 110 Q 98 140, 110 170
               M 242 110 Q 222 140, 210 170"
            fill="none"
            stroke="#7d6050"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.6"
          />

          {/* Clean specular highlights */}
          <path
            d="M 116 74 Q 128 102, 134 122
               M 160 58 L 160 112
               M 204 74 Q 192 102, 186 122"
            fill="none"
            stroke="#fffaf5"
            strokeWidth="3.8"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>
      );

    case "clam":
      return (
        <g className="shell-part shell-clam-top">
          {/* Sculpted giant clam (Tridacna) with bold fluted waves along the crown */}
          <path
            d="M 68 164
               L 58 134 Q 68 118, 78 106
               L 74 82 Q 96 78, 110 72
               L 124 50 Q 144 58, 160 44
               Q 176 58, 196 50
               L 210 72 Q 224 78, 246 82
               L 242 106 Q 252 118, 262 134
               L 252 164
               Q 206 180, 160 180
               Q 114 180, 68 164 Z"
            fill="url(#grad-clam-top)"
            stroke={OUTLINE}
            strokeWidth={STROKE_W}
            strokeLinejoin="round"
          />

          {/* Sculpted fluted ribs */}
          <path
            d="M 110 72 Q 124 122, 134 174
               M 160 46 L 160 176
               M 210 72 Q 196 122, 186 174
               M 78 106 Q 98 138, 110 172
               M 242 106 Q 222 138, 210 172"
            fill="none"
            stroke="#334155"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.52"
          />

          {/* Pearl sheen highlight */}
          <path
            d="M 126 60 Q 160 52, 194 60"
            fill="none"
            stroke="#f8fafc"
            strokeWidth="3.8"
            strokeLinecap="round"
            opacity="0.78"
          />
          <path
            d="M 80 162 Q 160 176, 240 162"
            fill="none"
            stroke="url(#grad-nacre-rim)"
            strokeWidth="3.8"
            strokeLinecap="round"
            opacity="0.75"
          />
        </g>
      );

    case "conch":
      return (
        <g className="shell-part shell-conch-top">
          {/* Natural terracotta spiral conch */}
          <path
            d="M 162 28
               L 176 54
               L 196 48 L 196 68
               L 222 64 L 216 88
               L 246 92 L 234 116
               C 252 132, 254 150, 246 168
               Q 204 178, 160 178
               Q 116 178, 74 168
               C 66 150, 68 132, 86 116
               L 74 92 L 104 88
               L 98 64 L 124 68
               L 124 48 L 146 54 Z"
            fill="url(#grad-conch-top)"
            stroke={OUTLINE}
            strokeWidth={STROKE_W}
            strokeLinejoin="round"
          />

          {/* Tiered whorl suture lines */}
          <path
            d="M 142 56 Q 160 64, 178 56 M 118 76 Q 160 88, 202 76 M 96 102 Q 160 116, 224 102"
            fill="none"
            stroke="#732e19"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.6"
          />
          <path
            d="M 156 42 L 146 54 M 126 70 Q 146 76, 164 74"
            fill="none"
            stroke="#ffd8c2"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>
      );

    case "nautilus":
      return (
        <g className="shell-part shell-nautilus-top">
          {/* Asymmetric coiled nautilus silhouette — sweeping hood on left, tucked spiral volute on right */}
          <path
            d="M 66 166
               C 48 122, 68 62, 136 48
               C 188 38, 232 62, 244 96
               C 262 104, 266 134, 248 166
               Q 204 178, 160 178
               Q 114 178, 66 166 Z"
            fill="url(#grad-nautilus-top)"
            stroke={OUTLINE}
            strokeWidth={STROKE_W}
            strokeLinejoin="round"
          />

          {/* Organic nautilus chamber stripes */}
          <path
            d="M 96 76 C 112 88, 108 106, 94 120
               M 126 56 C 140 74, 134 96, 122 114
               M 160 48 C 172 68, 166 92, 156 110
               M 194 56 C 202 76, 196 96, 188 114
               M 222 76 C 226 94, 218 110, 210 124"
            fill="none"
            stroke="#4d3218"
            strokeWidth="5.5"
            strokeLinecap="round"
            opacity="0.75"
          />
          {/* Tucked spiral volute */}
          <path
            d="M 244 96 C 226 98, 214 114, 222 132 C 228 144, 244 140, 242 126 C 240 116, 230 118, 232 126"
            fill="none"
            stroke="#3d2611"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
        </g>
      );

    case "cowrie":
      return (
        <g className="shell-part shell-cowrie-top">
          {/* Sculpted tapered cowrie with pronounced shoulder ridges & flared terminals */}
          <path
            d="M 64 162
               L 54 140
               C 58 104, 86 74, 128 62
               L 160 52 L 192 62
               C 234 74, 262 104, 266 140
               L 256 162
               Q 206 178, 160 178
               Q 114 178, 64 162 Z"
            fill="url(#grad-cowrie-top)"
            stroke={OUTLINE}
            strokeWidth={STROKE_W}
            strokeLinejoin="round"
          />

          {/* Subtle dorsal ridge & organic cowrie markings */}
          <path
            d="M 96 86 Q 160 68, 224 86"
            fill="none"
            stroke="#c6f6ee"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.55"
          />
          <circle cx="106" cy="96" r="7.5" fill="#14332d" opacity="0.45" />
          <circle cx="214" cy="94" r="8" fill="#14332d" opacity="0.45" />
          <circle cx="160" cy="72" r="6" fill="#14332d" opacity="0.4" />
          <circle cx="88" cy="122" r="5" fill="#14332d" opacity="0.38" />
          <circle cx="232" cy="120" r="5.5" fill="#14332d" opacity="0.38" />

          {/* Cowrie lip teeth */}
          <path
            d="M 96 164 L 98 172 M 112 167 L 113 175 M 128 169 L 128 177 M 144 170 L 144 178 M 160 170 L 160 178 M 176 170 L 176 178 M 192 169 L 192 177 M 208 167 L 207 175 M 224 164 L 222 172"
            fill="none"
            stroke="#0f2924"
            strokeWidth="2.8"
            strokeLinecap="round"
            opacity="0.65"
          />
        </g>
      );

    case "oyster":
      return (
        <g className="shell-part shell-oyster-top">
          {/* Charcoal obsidian ruffled oyster */}
          <path
            d="M 70 166
               C 54 146, 62 122, 76 108
               C 68 88, 86 68, 108 70
               C 116 52, 142 46, 158 56
               C 176 44, 202 52, 210 68
               C 234 66, 250 86, 242 108
               C 258 122, 264 146, 250 166
               Q 206 180, 160 180
               Q 114 180, 70 166 Z"
            fill="url(#grad-oyster-top)"
            stroke={OUTLINE}
            strokeWidth={STROKE_W}
            strokeLinejoin="round"
          />

          {/* Layered oyster plates */}
          <path
            d="M 98 86 Q 128 74, 158 84 Q 190 72, 222 86 M 82 110 Q 116 96, 156 106 Q 196 96, 236 112"
            fill="none"
            stroke="#71717a"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d="M 118 68 Q 158 58, 200 68"
            fill="none"
            stroke="#d4d4d8"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M 84 164 Q 160 176, 236 164"
            fill="none"
            stroke="url(#grad-nacre-rim)"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.8"
          />
        </g>
      );
  }
}

export function ShellBottom({ skin, fat = false }: ShellPartsProps) {
  const styles: Record<
    ShellSkinId,
    { fill: string; ridge: string; highlight: string }
  > = {
    scallop: {
      fill: "url(#grad-scallop-bot)",
      ridge: "#4a0b1c",
      highlight: "#ff9e7d",
    },
    clam: {
      fill: "url(#grad-clam-bot)",
      ridge: "#170b2b",
      highlight: "#c084fc",
    },
    conch: {
      fill: "url(#grad-conch-bot)",
      ridge: "#2e0519",
      highlight: "#ff70a6",
    },
    nautilus: {
      fill: "url(#grad-nautilus-bot)",
      ridge: "#1a110a",
      highlight: "#ffe066",
    },
    cowrie: {
      fill: "url(#grad-cowrie-bot)",
      ridge: "#022018",
      highlight: "#5cffb0",
    },
    oyster: {
      fill: "url(#grad-oyster-bot)",
      ridge: "#0f172a",
      highlight: "#7dd3fc",
    },
  };

  const { fill, ridge, highlight } = styles[skin];

  if (fat) {
    return (
      <g className="shell-part shell-bottom shell-fat-bottom">
        {/* Big round chubby lower shell belly */}
        <path
          d="M 58 164
             Q 160 186, 262 164
             C 268 214, 224 236, 160 236
             C 96 236, 52 214, 58 164 Z"
          fill={fill}
          stroke={OUTLINE}
          strokeWidth={STROKE_W}
          strokeLinejoin="round"
        />
        {/* Cute chubby belly highlight & ribs */}
        <path
          d="M 96 184 Q 112 214, 126 228 M 160 186 L 160 232 M 224 184 Q 208 214, 194 228"
          fill="none"
          stroke={ridge}
          strokeWidth="2.6"
          strokeLinecap="round"
          opacity="0.4"
        />
        <ellipse
          cx="160"
          cy="208"
          rx="36"
          ry="12"
          fill={highlight}
          opacity="0.45"
        />
      </g>
    );
  }

  return (
    <g className="shell-part shell-bottom">
      {/* Clean lower shell valve */}
      <path
        d="M 76 164
           Q 160 184, 244 164
           C 240 206, 206 224, 160 224
           C 114 224, 80 206, 76 164 Z"
        fill={fill}
        stroke={OUTLINE}
        strokeWidth={STROKE_W}
        strokeLinejoin="round"
      />

      {/* Lower shell ribs */}
      <path
        d="M 106 176 Q 118 202, 130 216
           M 134 180 Q 140 204, 146 220
           M 160 182 L 160 222
           M 186 180 Q 180 204, 174 220
           M 214 176 Q 202 202, 190 216"
        fill="none"
        stroke={ridge}
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.45"
      />

      {/* Subtle lip highlight */}
      <path
        d="M 102 184 Q 160 198, 218 184"
        fill="none"
        stroke={highlight}
        strokeWidth="3.2"
        strokeLinecap="round"
        opacity="0.5"
      />
    </g>
  );
}
