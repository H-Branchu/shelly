import type {
  GlassesId,
  HatId,
  PantsId,
  ShellSkinId,
  ShirtId,
} from "./types";

const OUTLINE = "#120e1a";
const SW = 4.8;

const HAT_OFFSET_BY_SKIN: Record<ShellSkinId, { y: number; scale: number }> = {
  scallop: { y: -4, scale: 0.8 },
  clam: { y: -2, scale: 0.82 },
  conch: { y: -20, scale: 0.74 },
  nautilus: { y: -4, scale: 0.8 },
  cowrie: { y: -2, scale: 0.82 },
  oyster: { y: -8, scale: 0.8 },
};

/* ============================================================================
   HATS (mounted on .shelly-hat inside .shelly-shell-top)
   ============================================================================ */
export function ShellyHat({
  hat,
  skin,
}: {
  hat: HatId;
  skin: ShellSkinId;
}) {
  if (hat === "none") return null;
  const { y, scale } = HAT_OFFSET_BY_SKIN[skin];

  return (
    <g transform={`translate(0 ${y})`}>
      <g className={`shelly-hat shelly-hat-${hat}`}>
        <g
          transform={`translate(160 68) scale(${scale}) translate(-160 -68)`}
        >
      {hat === "bucket" && (
        <g>
          {/* Dark streetwear bucket hat with neon acid-lime trim */}
          <path
            d="M 86 76 Q 160 56, 234 76 Q 240 88, 224 90 Q 160 72, 96 90 Q 80 88, 86 76 Z"
            fill="#18181f"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Crown */}
          <path
            d="M 108 72 L 118 32 Q 160 24, 202 32 L 212 72 Q 160 60, 108 72 Z"
            fill="#22222c"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Neon lime festival band */}
          <path
            d="M 111 61 Q 160 50, 209 61 L 212 70 Q 160 59, 108 70 Z"
            fill="#c6ff00"
            stroke={OUTLINE}
            strokeWidth="3.5"
          />
          {/* Front metal grommets */}
          <circle cx="144" cy="46" r="3" fill="#c6ff00" stroke={OUTLINE} strokeWidth="2" />
          <circle cx="176" cy="46" r="3" fill="#c6ff00" stroke={OUTLINE} strokeWidth="2" />
        </g>
      )}

      {hat === "crown" && (
        <g>
          {/* Spiked gold & obsidian street crown */}
          <path
            d="M 114 70 L 106 24 L 138 44 L 160 12 L 182 44 L 214 24 L 206 70 Q 160 78, 114 70 Z"
            fill="#ffb703"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Dark metal base band */}
          <path
            d="M 115 62 Q 160 70, 205 62 L 206 70 Q 160 78, 114 70 Z"
            fill="#1f1b24"
            stroke={OUTLINE}
            strokeWidth="3"
          />
          {/* Crimson & cyan gems */}
          <polygon points="160,36 167,46 160,56 153,46" fill="#ff0055" stroke={OUTLINE} strokeWidth="2.8" />
          <circle cx="134" cy="52" r="4.5" fill="#00f5d4" stroke={OUTLINE} strokeWidth="2.6" />
          <circle cx="186" cy="52" r="4.5" fill="#00f5d4" stroke={OUTLINE} strokeWidth="2.6" />
        </g>
      )}

      {hat === "beanie" && (
        <g>
          {/* Chunky dark street beanie with neon woven patch */}
          <path
            d="M 102 72 C 102 30, 128 20, 160 20 C 192 20, 218 30, 218 72 Z"
            fill="#1f1f29"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Ribbing */}
          <path
            d="M 134 26 L 128 62 M 160 22 L 160 62 M 186 26 L 192 62"
            stroke="#0e0e14"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.85"
          />
          {/* Folded cuff */}
          <rect
            x="96"
            y="58"
            width="128"
            height="22"
            rx="10"
            fill="#2b2b38"
            stroke={OUTLINE}
            strokeWidth={SW}
          />
          {/* Neon festival logo patch */}
          <rect
            x="176"
            y="62"
            width="24"
            height="14"
            rx="3"
            fill="#ff2a70"
            stroke={OUTLINE}
            strokeWidth="2.5"
          />
          <path d="M 182 69 L 194 69" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}

      {hat === "cap" && (
        <g>
          {/* Matte-black & electric-red street snapback */}
          <path
            d="M 102 72 C 102 32, 130 22, 160 22 C 190 22, 218 32, 218 72 Z"
            fill="#181820"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Top button */}
          <circle cx="160" cy="21" r="5" fill="#ff2a55" stroke={OUTLINE} strokeWidth="3" />
          {/* Bold front emblem */}
          <polygon
            points="160,34 172,56 160,51 148,56"
            fill="#c6ff00"
            stroke={OUTLINE}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Flat street visor */}
          <path
            d="M 94 70 Q 160 58, 248 73 Q 252 85, 222 86 Q 160 74, 94 76 Z"
            fill="#ff2a55"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
        </g>
      )}

      {hat === "sailor" && (
        <g>
          {/* Street bandana / durag tie-back */}
          <path
            d="M 100 72 C 100 34, 128 24, 160 24 C 192 24, 220 34, 220 72 Q 160 60, 100 72 Z"
            fill="#d90429"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Paisley / street geometric accents */}
          <path
            d="M 124 44 L 136 44 M 184 44 L 196 44 M 154 38 L 166 38"
            stroke="#ffffff"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.85"
          />
          {/* Knotted headband */}
          <path
            d="M 96 64 Q 160 52, 224 64 L 222 76 Q 160 64, 98 76 Z"
            fill="#9b001d"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Side bandana tails */}
          <path
            d="M 222 66 L 246 56 L 240 72 L 222 74 Z M 222 72 L 248 80 L 238 92 L 218 76 Z"
            fill="#d90429"
            stroke={OUTLINE}
            strokeWidth="3.8"
            strokeLinejoin="round"
          />
        </g>
      )}

      {hat === "wizard" && (
        <g>
          {/* Dark rave / cyber-mage spiked hood hat */}
          <ellipse
            cx="160"
            cy="72"
            rx="78"
            ry="15"
            fill="#1e1038"
            stroke={OUTLINE}
            strokeWidth={SW}
          />
          <path
            d="M 112 70 L 148 8 Q 166 0, 184 18 L 172 34 L 208 70 Q 160 80, 112 70 Z"
            fill="#3b0764"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Electric cyan band */}
          <path
            d="M 116 64 Q 160 74, 204 64"
            fill="none"
            stroke="#00f5d4"
            strokeWidth="6"
            strokeLinecap="round"
          />
          {/* Lightning bolt sigil */}
          <path
            d="M 162 28 L 152 44 L 161 44 L 155 58 L 170 40 L 161 40 Z"
            fill="#c6ff00"
            stroke={OUTLINE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </g>
      )}
        </g>
      </g>
    </g>
  );
}

/* ============================================================================
   GLASSES (mounted on .shelly-glasses inside .shelly-face)
   ============================================================================ */
export function ShellyGlasses({ glasses }: { glasses: GlassesId }) {
  if (glasses === "none") return null;

  return (
    <g className={`shelly-glasses shelly-glasses-${glasses}`}>
      {glasses === "shades" && (
        <g>
          {/* Sharp angular wraparound rave shades with neon reflection */}
          <path d="M 148 131 L 172 131" stroke={OUTLINE} strokeWidth="5.5" strokeLinecap="round" />
          <path
            d="M 102 124 L 154 126 L 148 150 L 112 148 Z"
            fill="#0f1018"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          <path
            d="M 218 124 L 166 126 L 172 150 L 208 148 Z"
            fill="#0f1018"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Neon cyan & magenta lens glints */}
          <path d="M 112 142 L 128 128 M 174 142 L 190 128" stroke="#00f5d4" strokeWidth="3.8" strokeLinecap="round" opacity="0.85" />
          <path d="M 122 144 L 136 130 M 184 144 L 198 130" stroke="#ff2a70" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
        </g>
      )}

      {glasses === "round" && (
        <g>
          {/* Cyber rave visor */}
          <path
            d="M 102 126 Q 160 118, 218 126 L 212 148 Q 160 142, 108 148 Z"
            fill="#120b24"
            stroke="#00f5d4"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          <path
            d="M 114 134 Q 160 129, 206 134"
            fill="none"
            stroke="#c6ff00"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path d="M 120 142 L 142 128" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
        </g>
      )}

      {glasses === "heart" && (
        <g>
          <path d="M 150 136 L 170 136" stroke="#ff5d8f" strokeWidth="4.5" strokeLinecap="round" />
          <path
            d="M 132 154 C 110 142, 110 122, 122 122 C 128 122, 132 128, 132 128 C 132 128, 136 122, 142 122 C 154 122, 154 142, 132 154 Z"
            fill="#ff85a1"
            fillOpacity="0.45"
            stroke="#ff3366"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          <path
            d="M 188 154 C 166 142, 166 122, 178 122 C 184 122, 188 128, 188 128 C 188 128, 192 122, 198 122 C 210 122, 210 142, 188 154 Z"
            fill="#ff85a1"
            fillOpacity="0.45"
            stroke="#ff3366"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
        </g>
      )}

      {glasses === "star" && (
        <g>
          <path d="M 148 138 L 172 138" stroke="#f08c00" strokeWidth="4.5" strokeLinecap="round" />
          <polygon
            points="132,118 137,131 151,131 140,140 144,154 132,146 120,154 124,140 113,131 127,131"
            fill="#ffd43b"
            fillOpacity="0.55"
            stroke="#f08c00"
            strokeWidth="3.8"
            strokeLinejoin="round"
          />
          <polygon
            points="188,118 193,131 207,131 196,140 200,154 188,146 176,154 180,140 169,131 183,131"
            fill="#ffd43b"
            fillOpacity="0.55"
            stroke="#f08c00"
            strokeWidth="3.8"
            strokeLinejoin="round"
          />
        </g>
      )}

      {glasses === "pixel" && (
        <g>
          {/* Chunky 8-bit Deal With It shades */}
          <rect x="104" y="126" width="112" height="8" fill="#111111" />
          <rect x="110" y="134" width="42" height="14" fill="#111111" />
          <rect x="168" y="134" width="42" height="14" fill="#111111" />
          <rect x="116" y="134" width="6" height="6" fill="#ffffff" />
          <rect x="122" y="140" width="6" height="6" fill="#ffffff" />
          <rect x="174" y="134" width="6" height="6" fill="#ffffff" />
          <rect x="180" y="140" width="6" height="6" fill="#ffffff" />
        </g>
      )}

      {glasses === "monocle" && (
        <g>
          <circle
            cx="188"
            cy="138"
            r="19"
            fill="#e6fcf5"
            fillOpacity="0.3"
            stroke="#e6a817"
            strokeWidth="4.5"
          />
          {/* Dangling gold chain */}
          <path
            d="M 207 142 Q 220 162, 212 184"
            fill="none"
            stroke="#e6a817"
            strokeWidth="3"
            strokeDasharray="3 4"
            strokeLinecap="round"
          />
        </g>
      )}
    </g>
  );
}

/* ============================================================================
   SHIRTS (mounted on .shelly-shirt over the lower shell belly)
   Follows the exact outer contour of ShellBottom (normal or fat chubby variant)
   with stretched creases / popped-button details when `fat` is true.
   ============================================================================ */
export function ShellyShirt({
  shirt,
  fat = false,
}: {
  shirt: ShirtId;
  fat?: boolean;
}) {
  if (shirt === "none") return null;

  const SHIRT_BASE = fat
    ? "M 56 164 Q 160 186, 264 164 C 266 202, 230 218, 160 218 C 90 218, 54 202, 56 164 Z"
    : "M 74 163 Q 160 183, 246 163 C 243 198, 214 212, 160 212 C 106 212, 77 198, 74 163 Z";

  return (
    <g className={`shelly-shirt shelly-shirt-${shirt} ${fat ? "is-fat" : ""}`}>
      {shirt === "hawaiian" && (
        <g>
          {/* Dark-base neon palm festival shirt */}
          <path
            d={SHIRT_BASE}
            fill="#141422"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Open neon collar */}
          <path
            d="M 138 173 L 160 196 L 182 173"
            fill="#24243a"
            stroke={OUTLINE}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Neon pink & cyan tropical lightning/palm accents */}
          <path d="M 102 184 L 116 190 L 106 196" fill="none" stroke="#ff2a70" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 218 184 L 204 190 L 214 196" fill="none" stroke="#00f5d4" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="160" cy="202" r="4.5" fill="#c6ff00" />
        </g>
      )}

      {shirt === "hoodie" && (
        <g>
          {/* Oversized charcoal streetwear hoodie with neon graphic */}
          <path
            d={SHIRT_BASE}
            fill="#1c1c26"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Kangaroo pocket */}
          <path
            d="M 128 190 L 192 190 L 184 208 L 136 208 Z"
            fill="#12121a"
            stroke={OUTLINE}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Neon lime drawstrings */}
          <path
            d="M 148 176 L 146 195 M 172 176 L 174 195"
            stroke="#c6ff00"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
          {/* Street chest bar */}
          <rect x="150" y="196" width="20" height="5" rx="2" fill="#ff2a70" />
        </g>
      )}

      {shirt === "striped" && (
        <g>
          {/* Black & neon-cyan rave jersey */}
          <path
            d={SHIRT_BASE}
            fill="#11131a"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          <path
            d="M 80 180 Q 160 195, 240 180 M 88 194 Q 160 208, 232 194"
            fill="none"
            stroke="#00f5d4"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
        </g>
      )}

      {shirt === "tuxedo" && (
        <g>
          {/* Sharp open black blazer + iced-out gold chain */}
          <path
            d={SHIRT_BASE}
            fill="#16161e"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Deep V tee */}
          <path
            d="M 138 174 L 160 208 L 182 174 Z"
            fill="#2b2b38"
            stroke={OUTLINE}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Heavy gold Cuban chain */}
          <path
            d="M 136 177 Q 160 202, 184 177"
            fill="none"
            stroke="#ffb703"
            strokeWidth="5.5"
            strokeDasharray="6 3"
            strokeLinecap="round"
          />
          <polygon
            points="160,192 167,201 160,208 153,201"
            fill="#ffd43b"
            stroke={OUTLINE}
            strokeWidth="2.5"
          />
        </g>
      )}

      {shirt === "bib" && (
        <g>
          {/* Leather biker vest with studs */}
          <path
            d={SHIRT_BASE}
            fill="#1e1b24"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Center zipper */}
          <path d="M 160 176 L 160 210" stroke="#cbd5e1" strokeWidth="3.5" strokeDasharray="4 3" />
          {/* Lapels */}
          <path d="M 134 175 L 154 192 L 138 196 Z M 186 175 L 166 192 L 182 196 Z" fill="#2d2936" stroke={OUTLINE} strokeWidth="2.8" strokeLinejoin="round" />
          {/* Silver studs */}
          <circle cx="110" cy="184" r="3.8" fill="#e2e8f0" stroke={OUTLINE} strokeWidth="2" />
          <circle cx="210" cy="184" r="3.8" fill="#e2e8f0" stroke={OUTLINE} strokeWidth="2" />
          <circle cx="122" cy="198" r="3.2" fill="#e2e8f0" stroke={OUTLINE} strokeWidth="2" />
          <circle cx="198" cy="198" r="3.2" fill="#e2e8f0" stroke={OUTLINE} strokeWidth="2" />
        </g>
      )}

      {shirt === "sweater" && (
        <g>
          {/* Flame-orange & black bomber jacket */}
          <path
            d={SHIRT_BASE}
            fill="#ff5400"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Black racing chevron */}
          <path
            d="M 88 188 L 160 202 L 232 188"
            fill="none"
            stroke="#120e1a"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M 160 177 L 160 210" stroke="#120e1a" strokeWidth="4" />
        </g>
      )}

      {/* Stretched fabric creases when Shelly is Too Full */}
      {fat && (
        <g stroke={OUTLINE} strokeWidth="2.4" strokeLinecap="round" opacity="0.35">
          <path d="M 76 186 Q 94 192, 108 188" fill="none" />
          <path d="M 244 186 Q 226 192, 212 188" fill="none" />
        </g>
      )}
    </g>
  );
}

/* ============================================================================
   PANTS (mounted on .shelly-pants at the base of the shell / top of legs)
   Wraps the full lower curve of ShellBottom (normal or fat chubby variant).
   ============================================================================ */
export function ShellyPants({
  pants,
  fat = false,
}: {
  pants: PantsId;
  fat?: boolean;
}) {
  if (pants === "none") return null;

  return (
    <g
      className={`shelly-pants shelly-pants-${pants} ${fat ? "is-fat" : ""}`}
      transform={
        fat ? "translate(160 206) scale(1.18 1.06) translate(-160 -206)" : undefined
      }
    >
      {pants === "shorts" && (
        <g>
          {/* Street boardshorts with neon stripe */}
          <path
            d="M 80 192 Q 160 206, 240 192 C 238 214, 224 226, 218 236 L 172 236 L 160 222 L 148 236 L 102 236 C 96 226, 82 214, 80 192 Z"
            fill="#1c1c28"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          <path d="M 86 202 Q 160 214, 234 202" fill="none" stroke="#ff2a70" strokeWidth="4" />
        </g>
      )}

      {pants === "jeans" && (
        <g>
          {/* Ripped dark denim with wallet chain */}
          <path
            d="M 80 192 Q 160 206, 240 192 C 238 214, 222 224, 214 246 L 172 246 L 160 224 L 148 246 L 106 246 C 98 224, 82 214, 80 192 Z"
            fill="#1e293b"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Distressed knee rips */}
          <path d="M 116 228 L 136 228 M 184 228 L 204 228" stroke="#94a3b8" strokeWidth="3.2" strokeLinecap="round" />
          {/* Silver wallet chain */}
          <path d="M 94 202 Q 112 222, 134 208" fill="none" stroke="#e2e8f0" strokeWidth="3" strokeDasharray="4 3" strokeLinecap="round" />
        </g>
      )}

      {pants === "skirt" && (
        <g>
          {/* Dark plaid / punk pleated skirt */}
          <path
            d="M 80 192 Q 160 206, 240 192 L 244 236 Q 160 248, 76 236 Z"
            fill="#9b002c"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          <path
            d="M 114 202 L 106 236 M 142 206 L 140 238 M 178 206 L 180 238 M 206 202 L 214 236"
            stroke="#120e1a"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.85"
          />
        </g>
      )}

      {pants === "joggers" && (
        <g>
          {/* Black techwear track pants with neon lime side stripes */}
          <path
            d="M 80 192 Q 160 206, 240 192 C 238 214, 220 224, 212 244 L 174 244 L 160 224 L 146 244 L 108 244 C 100 224, 82 214, 80 192 Z"
            fill="#16161e"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          <path d="M 92 206 L 108 238 M 228 206 L 212 238" stroke="#c6ff00" strokeWidth="4" strokeLinecap="round" />
          <path d="M 155 204 L 153 218 M 165 204 L 167 218" stroke="#c6ff00" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}

      {pants === "tutu" && (
        <g>
          {/* Cyber neon-violet rave skirt */}
          <path
            d="M 80 192 Q 160 206, 240 192
               Q 256 218, 234 234
               Q 210 226, 194 238
               Q 176 226, 160 240
               Q 144 226, 126 238
               Q 110 226, 86 234
               Q 64 218, 80 192 Z"
            fill="#5b21b6"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          <path d="M 86 196 Q 160 208, 234 196" fill="none" stroke="#00f5d4" strokeWidth="5" strokeLinecap="round" />
        </g>
      )}

      {pants === "cargo" && (
        <g>
          {/* Baggy tactical olive/charcoal festival cargos with straps */}
          <path
            d="M 80 192 Q 160 206, 240 192 C 238 214, 224 226, 220 238 L 170 238 L 160 222 L 150 238 L 100 238 C 96 226, 82 214, 80 192 Z"
            fill="#364133"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Side cargo pockets */}
          <rect x="96" y="212" width="19" height="15" rx="3" fill="#232b21" stroke={OUTLINE} strokeWidth="3" />
          <rect x="205" y="212" width="19" height="15" rx="3" fill="#232b21" stroke={OUTLINE} strokeWidth="3" />
          {/* Tech strap accent */}
          <path d="M 102 227 L 108 238 M 218 227 L 212 238" stroke="#ff5400" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
    </g>
  );
}
