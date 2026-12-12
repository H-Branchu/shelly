import type { ShellSkinId } from "./types";

interface ShellPartsProps {
  skin: ShellSkinId;
  fat?: boolean;
}

const OUTLINE = "#2b1d2e";
const STROKE_W = 5;

/**
 * Shared SVG gradients & subtle speckle/grain definitions for rich shell textures.
 */
export function ShellDefs() {
  return (
    <defs>
      {/* Scallop gradients */}
      <linearGradient id="grad-scallop-top" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#ffd2be" />
        <stop offset="55%" stopColor="#ffaa8a" />
        <stop offset="100%" stopColor="#f28460" />
      </linearGradient>
      <linearGradient id="grad-scallop-bot" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#f79674" />
        <stop offset="100%" stopColor="#df6c4a" />
      </linearGradient>

      {/* Clam gradients */}
      <radialGradient id="grad-clam-top" cx="42%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#ede4ff" />
        <stop offset="50%" stopColor="#c7afff" />
        <stop offset="100%" stopColor="#9d7ce6" />
      </radialGradient>
      <linearGradient id="grad-clam-bot" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#b596f8" />
        <stop offset="100%" stopColor="#8664d4" />
      </linearGradient>

      {/* Conch gradients */}
      <linearGradient id="grad-conch-top" x1="20%" y1="0%" x2="80%" y2="100%">
        <stop offset="0%" stopColor="#ffd1dc" />
        <stop offset="50%" stopColor="#ff94ae" />
        <stop offset="100%" stopColor="#e56384" />
      </linearGradient>
      <linearGradient id="grad-conch-bot" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#f47c9b" />
        <stop offset="100%" stopColor="#cc4c6d" />
      </linearGradient>

      {/* Nautilus gradients */}
      <radialGradient id="grad-nautilus-top" cx="38%" cy="30%" r="75%">
        <stop offset="0%" stopColor="#fff3dc" />
        <stop offset="55%" stopColor="#f4d09b" />
        <stop offset="100%" stopColor="#d99f5c" />
      </radialGradient>
      <linearGradient id="grad-nautilus-bot" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#e4b474" />
        <stop offset="100%" stopColor="#b87638" />
      </linearGradient>

      {/* Cowrie gradients */}
      <radialGradient id="grad-cowrie-top" cx="35%" cy="25%" r="72%">
        <stop offset="0%" stopColor="#e6fff4" />
        <stop offset="48%" stopColor="#9ce8c9" />
        <stop offset="100%" stopColor="#56be96" />
      </radialGradient>
      <linearGradient id="grad-cowrie-bot" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#84dbb7" />
        <stop offset="100%" stopColor="#46a882" />
      </linearGradient>

      {/* Oyster gradients */}
      <linearGradient id="grad-oyster-top" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#e5f2ff" />
        <stop offset="45%" stopColor="#b4d6fa" />
        <stop offset="100%" stopColor="#7aa8dc" />
      </linearGradient>
      <linearGradient id="grad-oyster-bot" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#9ac3ee" />
        <stop offset="100%" stopColor="#6591c7" />
      </linearGradient>

      {/* Subtle pearlescent inner rim */}
      <linearGradient id="grad-nacre-rim" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#fff3f8" />
        <stop offset="50%" stopColor="#fffdf5" />
        <stop offset="100%" stopColor="#e6f8ff" />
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
      scallop: "#d96543",
      clam: "#7d5bc7",
      conch: "#c74366",
      nautilus: "#b8642c",
      cowrie: "#3da882",
      oyster: "#5a88bf",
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
          {/* Scallop hinge "ears" (auricles) peeking out at the sides */}
          <path
            d="M 64 166 L 56 148 L 80 144 Z M 256 166 L 264 148 L 240 144 Z"
            fill="#f28460"
            stroke={OUTLINE}
            strokeWidth={4.5}
            strokeLinejoin="round"
          />

          {/* Distinct 7-lobe scalloped fan dome */}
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

          {/* Alternating shaded flute troughs */}
          <path
            d="M 108 80 Q 124 124, 134 172
               M 148 62 Q 152 118, 154 175
               M 172 62 Q 168 118, 166 175
               M 212 80 Q 196 124, 186 172
               M 78 110 Q 98 140, 110 170
               M 242 110 Q 222 140, 210 170"
            fill="none"
            stroke="#d96543"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Highlighted rib crests next to troughs */}
          <path
            d="M 116 74 Q 128 102, 134 122
               M 160 58 L 160 112
               M 204 74 Q 192 102, 186 122
               M 88 96 Q 100 114, 108 126"
            fill="none"
            stroke="#ffe6da"
            strokeWidth="4.5"
            strokeLinecap="round"
            opacity="0.8"
          />

          {/* Concentric growth rings */}
          <path
            d="M 86 120 Q 160 96, 234 120"
            fill="none"
            stroke="#c95a3a"
            strokeWidth="2.2"
            strokeDasharray="6 6"
            strokeLinecap="round"
            opacity="0.4"
          />
          <path
            d="M 102 96 Q 160 76, 218 96"
            fill="none"
            stroke="#c95a3a"
            strokeWidth="2"
            strokeDasharray="5 7"
            strokeLinecap="round"
            opacity="0.35"
          />

          {/* Soft speckle texture */}
          <circle cx="98" cy="108" r="2" fill="#c95a3a" opacity="0.4" />
          <circle cx="222" cy="112" r="2.2" fill="#c95a3a" opacity="0.4" />
          <circle cx="144" cy="82" r="1.8" fill="#c95a3a" opacity="0.35" />
          <circle cx="178" cy="88" r="2" fill="#c95a3a" opacity="0.35" />
        </g>
      );

    case "clam":
      return (
        <g className="shell-part shell-clam-top">
          {/* Classic bivalve silhouette with subtle umbo peak at top */}
          <path
            d="M 68 164
               C 58 118, 86 72, 134 62
               C 146 52, 174 52, 186 62
               C 234 72, 262 118, 252 164
               Q 206 180, 160 180
               Q 114 180, 68 164 Z"
            fill="url(#grad-clam-top)"
            stroke={OUTLINE}
            strokeWidth={STROKE_W}
            strokeLinejoin="round"
          />

          {/* Umbo spiral/beak detail at top */}
          <path
            d="M 142 64 Q 160 56, 178 64"
            fill="none"
            stroke="#7d5bc7"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Concentric bivalve growth rings */}
          <path
            d="M 114 82 Q 160 66, 206 82"
            fill="none"
            stroke="#7d5bc7"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.45"
          />
          <path
            d="M 92 104 Q 160 82, 228 104"
            fill="none"
            stroke="#7d5bc7"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.45"
          />
          <path
            d="M 78 130 Q 160 106, 242 130"
            fill="none"
            stroke="#7d5bc7"
            strokeWidth="2.5"
            strokeDasharray="10 6"
            strokeLinecap="round"
            opacity="0.35"
          />

          {/* Highlight bands along growth rings */}
          <path
            d="M 118 78 Q 160 64, 202 78"
            fill="none"
            stroke="#f5efff"
            strokeWidth="4.5"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M 98 99 Q 134 86, 168 88"
            fill="none"
            stroke="#f5efff"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Fine radial striations */}
          <path
            d="M 160 60 L 160 96 M 130 68 L 122 104 M 190 68 L 198 104 M 102 88 L 88 122 M 218 88 L 232 122"
            fill="none"
            stroke="#8a68d6"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.35"
          />

          {/* Subtle pearlescent lip highlight */}
          <path
            d="M 80 162 Q 160 176, 240 162"
            fill="none"
            stroke="url(#grad-nacre-rim)"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.85"
          />
        </g>
      );

    case "conch":
      return (
        <g className="shell-part shell-conch-top">
          {/* Asymmetric tiered spire & shoulder horns */}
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

          {/* Tiered spiral whorl suture lines */}
          <path
            d="M 142 56 Q 160 64, 178 56"
            fill="none"
            stroke="#c74366"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M 118 76 Q 160 88, 202 76"
            fill="none"
            stroke="#c74366"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M 96 102 Q 160 116, 224 102"
            fill="none"
            stroke="#c74366"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Diagonal textured shell ridges */}
          <path
            d="M 132 82 L 124 104 M 160 84 L 160 108 M 188 82 L 196 104 M 104 108 L 96 128 M 216 108 L 224 128"
            fill="none"
            stroke="#d64e72"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.45"
          />

          {/* Glossy highlights on spire & shoulder */}
          <path
            d="M 156 42 L 146 54 M 126 70 Q 146 76, 164 74"
            fill="none"
            stroke="#ffe3ea"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.85"
          />
          <circle cx="110" cy="94" r="3" fill="#ffe3ea" opacity="0.8" />
          <circle cx="212" cy="94" r="2.5" fill="#ffe3ea" opacity="0.7" />
        </g>
      );

    case "nautilus":
      return (
        <g className="shell-part shell-nautilus-top">
          {/* Chambered rounded spiral dome with slight side coil */}
          <path
            d="M 70 166
               C 62 114, 90 60, 154 56
               C 214 52, 256 96, 250 166
               Q 206 178, 160 178
               Q 114 178, 70 166 Z"
            fill="url(#grad-nautilus-top)"
            stroke={OUTLINE}
            strokeWidth={STROKE_W}
            strokeLinejoin="round"
          />

          {/* Iconic curved nautilus flame/tiger chamber stripes */}
          <path
            d="M 104 74 C 118 86, 114 102, 100 116
               M 132 60 C 144 76, 138 96, 126 112
               M 162 56 C 172 74, 166 94, 158 110
               M 192 62 C 198 80, 192 98, 186 114
               M 218 78 C 222 94, 214 108, 208 122
               M 84 104 C 96 114, 94 128, 84 140"
            fill="none"
            stroke="#b8642c"
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.72"
          />

          {/* Thin cream chamber septa highlights */}
          <path
            d="M 140 62 C 150 76, 146 92, 136 106
               M 170 59 C 178 74, 174 90, 166 104"
            fill="none"
            stroke="#fff6e6"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.8"
          />

          {/* Visible spiral umbilicus curl on upper right */}
          <path
            d="M 224 128 C 232 122, 236 132, 228 138 C 220 142, 214 134, 218 126"
            fill="none"
            stroke="#8f4a1d"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.75"
          />

          {/* Subtle porcelain sheen */}
          <ellipse
            cx="124"
            cy="84"
            rx="18"
            ry="6.5"
            transform="rotate(-24 124 84)"
            fill="#fff8eb"
            opacity="0.82"
          />
        </g>
      );

    case "cowrie":
      return (
        <g className="shell-part shell-cowrie-top">
          {/* Smooth glossy domed oval */}
          <path
            d="M 72 164
               C 66 96, 102 56, 160 56
               C 218 56, 254 96, 248 164
               Q 206 178, 160 178
               Q 114 178, 72 164 Z"
            fill="url(#grad-cowrie-top)"
            stroke={OUTLINE}
            strokeWidth={STROKE_W}
            strokeLinejoin="round"
          />

          {/* Dorsal mantle line */}
          <path
            d="M 104 80 Q 160 68, 216 80"
            fill="none"
            stroke="#e8fff5"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Organic cowrie spots & ocelli rings */}
          <circle cx="106" cy="94" r="9" fill="#3da882" opacity="0.65" />
          <circle cx="106" cy="94" r="4.5" fill="#c9f7e3" opacity="0.55" />

          <circle cx="212" cy="92" r="10" fill="#3da882" opacity="0.65" />
          <circle cx="212" cy="92" r="5" fill="#c9f7e3" opacity="0.55" />

          <circle cx="158" cy="74" r="7.5" fill="#3da882" opacity="0.6" />
          <circle cx="130" cy="84" r="4.5" fill="#3da882" opacity="0.55" />
          <circle cx="186" cy="82" r="5" fill="#3da882" opacity="0.55" />
          <circle cx="92" cy="118" r="6" fill="#3da882" opacity="0.55" />
          <circle cx="228" cy="116" r="6.5" fill="#3da882" opacity="0.55" />
          <circle cx="84" cy="142" r="4" fill="#3da882" opacity="0.45" />
          <circle cx="236" cy="142" r="4" fill="#3da882" opacity="0.45" />

          {/* Iconic cowrie toothed ridges along the lower lip */}
          <path
            d="M 96 164 L 98 172 M 112 167 L 113 175 M 128 169 L 128 177 M 144 170 L 144 178 M 160 170 L 160 178 M 176 170 L 176 178 M 192 169 L 192 177 M 208 167 L 207 175 M 224 164 L 222 172"
            fill="none"
            stroke="#2e8768"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.65"
          />

          {/* High-gloss enamel highlight */}
          <path
            d="M 118 72 C 134 62, 156 60, 174 63"
            fill="none"
            stroke="#ffffff"
            strokeWidth="7"
            strokeLinecap="round"
            opacity="0.88"
          />
        </g>
      );

    case "oyster":
      return (
        <g className="shell-part shell-oyster-top">
          {/* Irregular ruffled fluted oyster silhouette */}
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

          {/* Layered wavy growth lamellae (flaky oyster plates) */}
          <path
            d="M 98 86 Q 128 74, 158 84 Q 190 72, 222 86"
            fill="none"
            stroke="#5a88bf"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M 82 110 Q 116 96, 156 106 Q 196 96, 236 112"
            fill="none"
            stroke="#5a88bf"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d="M 118 68 Q 158 58, 200 68"
            fill="none"
            stroke="#eef7ff"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d="M 92 104 Q 124 92, 154 100"
            fill="none"
            stroke="#eef7ff"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.75"
          />

          {/* Radial fluted creases */}
          <path
            d="M 108 72 L 116 106 M 158 58 L 158 98 M 208 70 L 200 106 M 78 112 L 94 134 M 240 112 L 224 134"
            fill="none"
            stroke="#527eb5"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.45"
          />

          {/* Nacre shimmer along inner lip */}
          <path
            d="M 84 164 Q 160 176, 236 164"
            fill="none"
            stroke="url(#grad-nacre-rim)"
            strokeWidth="4.5"
            strokeLinecap="round"
            opacity="0.85"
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
      ridge: "#b84e30",
      highlight: "#ffc4ae",
    },
    clam: {
      fill: "url(#grad-clam-bot)",
      ridge: "#6b4cb5",
      highlight: "#dfd1ff",
    },
    conch: {
      fill: "url(#grad-conch-bot)",
      ridge: "#ab3958",
      highlight: "#ffc2d2",
    },
    nautilus: {
      fill: "url(#grad-nautilus-bot)",
      ridge: "#8f5120",
      highlight: "#fce3bf",
    },
    cowrie: {
      fill: "url(#grad-cowrie-bot)",
      ridge: "#2e8768",
      highlight: "#ccf7e4",
    },
    oyster: {
      fill: "url(#grad-oyster-bot)",
      ridge: "#4a73a6",
      highlight: "#d8ebff",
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
      {/* Lower shell valve */}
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

      {/* Textured lower ribs radiating down to the hinge */}
      <path
        d="M 106 176 Q 118 202, 130 216
           M 134 180 Q 140 204, 146 220
           M 160 182 L 160 222
           M 186 180 Q 180 204, 174 220
           M 214 176 Q 202 202, 190 216"
        fill="none"
        stroke={ridge}
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.45"
      />

      {/* Growth arc on bottom shell */}
      <path
        d="M 96 196 Q 160 214, 224 196"
        fill="none"
        stroke={ridge}
        strokeWidth="2.4"
        strokeDasharray="8 6"
        strokeLinecap="round"
        opacity="0.38"
      />

      {/* Soft specular lip highlight */}
      <path
        d="M 102 184 Q 160 198, 218 184"
        fill="none"
        stroke={highlight}
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.55"
      />
    </g>
  );
}
