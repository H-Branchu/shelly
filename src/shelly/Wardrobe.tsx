import type {
  GlassesId,
  HatId,
  PantsId,
  ShellSkinId,
  ShirtId,
} from "./types";

const OUTLINE = "#2b1d2e";
const SW = 4.5;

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
          {/* Brim */}
          <path
            d="M 88 76 Q 160 56, 232 76 Q 238 88, 224 90 Q 160 72, 96 90 Q 82 88, 88 76 Z"
            fill="#ffe066"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Crown */}
          <path
            d="M 108 72 L 120 34 Q 160 26, 200 34 L 212 72 Q 160 60, 108 72 Z"
            fill="#ffe066"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Coral band */}
          <path
            d="M 111 62 Q 160 51, 209 62 L 212 71 Q 160 60, 108 71 Z"
            fill="#ff6b6b"
            stroke={OUTLINE}
            strokeWidth="3.5"
          />
        </g>
      )}

      {hat === "crown" && (
        <g>
          <path
            d="M 118 68 L 112 28 L 140 46 L 160 18 L 180 46 L 208 28 L 202 68 Q 160 76, 118 68 Z"
            fill="#ffd43b"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          <circle cx="160" cy="48" r="6" fill="#ff4d6d" stroke={OUTLINE} strokeWidth="3" />
          <circle cx="136" cy="54" r="4.5" fill="#4dabf7" stroke={OUTLINE} strokeWidth="2.8" />
          <circle cx="184" cy="54" r="4.5" fill="#4dabf7" stroke={OUTLINE} strokeWidth="2.8" />
          <circle cx="112" cy="26" r="4" fill="#fff3bf" stroke={OUTLINE} strokeWidth="2.5" />
          <circle cx="160" cy="16" r="4.5" fill="#fff3bf" stroke={OUTLINE} strokeWidth="2.5" />
          <circle cx="208" cy="26" r="4" fill="#fff3bf" stroke={OUTLINE} strokeWidth="2.5" />
        </g>
      )}

      {hat === "beanie" && (
        <g>
          {/* Pom-pom */}
          <circle cx="160" cy="20" r="13" fill="#fff5f5" stroke={OUTLINE} strokeWidth={SW} />
          {/* Dome */}
          <path
            d="M 102 72 C 102 32, 130 22, 160 22 C 190 22, 218 32, 218 72 Z"
            fill="#ff6b6b"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Ribbing */}
          <path
            d="M 134 28 L 128 64 M 160 24 L 160 64 M 186 28 L 192 64"
            stroke="#c92a2a"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.6"
          />
          {/* Folded cuff */}
          <rect
            x="96"
            y="60"
            width="128"
            height="20"
            rx="10"
            fill="#fa5252"
            stroke={OUTLINE}
            strokeWidth={SW}
          />
        </g>
      )}

      {hat === "cap" && (
        <g>
          {/* Dome */}
          <path
            d="M 102 72 C 102 34, 130 24, 160 24 C 190 24, 218 34, 218 72 Z"
            fill="#4dabf7"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Top button */}
          <circle cx="160" cy="23" r="5" fill="#1c7ed6" stroke={OUTLINE} strokeWidth="3" />
          {/* Front white panel */}
          <path
            d="M 134 70 C 134 40, 146 28, 160 28 C 174 28, 186 40, 186 70 Z"
            fill="#e7f5ff"
            stroke={OUTLINE}
            strokeWidth="3.5"
          />
          {/* Side/front visor */}
          <path
            d="M 96 70 Q 160 58, 244 74 Q 248 86, 220 86 Q 160 74, 96 76 Z"
            fill="#228be6"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
        </g>
      )}

      {hat === "sailor" && (
        <g>
          {/* White rounded cap */}
          <path
            d="M 104 68 C 102 34, 132 26, 160 26 C 188 26, 218 34, 216 68 Q 160 58, 104 68 Z"
            fill="#ffffff"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Upturned brim */}
          <path
            d="M 98 62 Q 160 48, 222 62 Q 220 78, 206 78 Q 160 66, 114 78 Q 100 78, 98 62 Z"
            fill="#edf2ff"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Navy ribbon & gold anchor dot */}
          <path
            d="M 110 64 Q 160 54, 210 64"
            fill="none"
            stroke="#1c2f6e"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <circle cx="160" cy="46" r="5.5" fill="#ffd43b" stroke={OUTLINE} strokeWidth="2.8" />
        </g>
      )}

      {hat === "wizard" && (
        <g>
          {/* Wide brim */}
          <ellipse
            cx="160"
            cy="72"
            rx="78"
            ry="15"
            fill="#5f3dc4"
            stroke={OUTLINE}
            strokeWidth={SW}
          />
          {/* Bent pointy cone */}
          <path
            d="M 112 70 L 148 10 Q 166 2, 184 18 L 172 34 L 208 70 Q 160 80, 112 70 Z"
            fill="#7048e8"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Gold band */}
          <path
            d="M 116 64 Q 160 74, 204 64"
            fill="none"
            stroke="#ffd43b"
            strokeWidth="6"
            strokeLinecap="round"
          />
          {/* Little stars */}
          <circle cx="146" cy="46" r="4" fill="#ffe066" />
          <circle cx="172" cy="52" r="3" fill="#ffe066" />
          <circle cx="158" cy="28" r="3" fill="#ffe066" />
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
          <path d="M 148 134 L 172 134" stroke={OUTLINE} strokeWidth="5" strokeLinecap="round" />
          <rect x="108" y="122" width="44" height="28" rx="9" fill="#2b2d42" stroke={OUTLINE} strokeWidth={SW} />
          <rect x="168" y="122" width="44" height="28" rx="9" fill="#2b2d42" stroke={OUTLINE} strokeWidth={SW} />
          <path d="M 116 142 L 130 128 M 176 142 L 190 128" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" opacity="0.5" />
        </g>
      )}

      {glasses === "round" && (
        <g>
          <path d="M 150 138 Q 160 132, 170 138" fill="none" stroke="#d4a017" strokeWidth="4" strokeLinecap="round" />
          <circle cx="132" cy="138" r="18" fill="#ffffff" fillOpacity="0.22" stroke="#d4a017" strokeWidth="4.5" />
          <circle cx="188" cy="138" r="18" fill="#ffffff" fillOpacity="0.22" stroke="#d4a017" strokeWidth="4.5" />
          <path d="M 122 128 Q 128 124, 134 126" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
          <path d="M 178 128 Q 184 124, 190 126" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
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
          <path
            d={SHIRT_BASE}
            fill="#2ec4b6"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Open collar */}
          <path
            d="M 140 173 L 160 194 L 180 173"
            fill="#cbf3f0"
            stroke={OUTLINE}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Cute hibiscus flowers */}
          <circle cx="110" cy="188" r="6.5" fill="#ff9f1c" />
          <circle cx="110" cy="188" r="2.3" fill="#ffffff" />
          <circle cx="210" cy="188" r="6.5" fill="#ff5d8f" />
          <circle cx="210" cy="188" r="2.3" fill="#ffffff" />
          <circle cx="160" cy="202" r="5" fill="#ffe066" />
          <circle cx="160" cy="202" r="1.8" fill="#ffffff" />
        </g>
      )}

      {shirt === "hoodie" && (
        <g>
          <path
            d={SHIRT_BASE}
            fill="#b197fc"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Kangaroo pocket */}
          <path
            d="M 130 191 L 190 191 L 183 207 L 137 207 Z"
            fill="#9775fa"
            stroke={OUTLINE}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Drawstrings */}
          <path
            d="M 149 176 L 147 194 M 171 176 L 173 194"
            stroke="#ffffff"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>
      )}

      {shirt === "striped" && (
        <g>
          <path
            d={SHIRT_BASE}
            fill="#ffffff"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          <path
            d="M 80 180 Q 160 195, 240 180 M 88 193 Q 160 207, 232 193"
            fill="none"
            stroke="#364fc7"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </g>
      )}

      {shirt === "tuxedo" && (
        <g>
          <path
            d={SHIRT_BASE}
            fill="#212529"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* White shirt V */}
          <path
            d="M 138 174 L 160 208 L 182 174 Z"
            fill="#ffffff"
            stroke={OUTLINE}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Red bowtie */}
          <path
            d="M 145 176 L 160 184 L 145 192 Z M 175 176 L 160 184 L 175 192 Z"
            fill="#ff4d6d"
            stroke={OUTLINE}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="160" cy="184" r="4" fill="#ff4d6d" stroke={OUTLINE} strokeWidth="2.5" />
        </g>
      )}

      {shirt === "bib" && (
        <g>
          <path
            d={SHIRT_BASE}
            fill="#4c6ef5"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Pocket */}
          <rect x="140" y="186" width="40" height="17" rx="4" fill="#3b5bdb" stroke={OUTLINE} strokeWidth="3" />
          {/* Brass buttons */}
          <circle cx="110" cy="182" r="4.5" fill="#ffd43b" stroke={OUTLINE} strokeWidth="2.5" />
          <circle cx="210" cy="182" r="4.5" fill="#ffd43b" stroke={OUTLINE} strokeWidth="2.5" />
        </g>
      )}

      {shirt === "sweater" && (
        <g>
          <path
            d={SHIRT_BASE}
            fill="#f08c00"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Cozy zigzag knit pattern */}
          <path
            d="M 88 188 L 104 182 L 120 192 L 136 182 L 152 192 L 168 182 L 184 192 L 200 182 L 216 192 L 232 186"
            fill="none"
            stroke="#fff3bf"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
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
          <path
            d="M 80 192 Q 160 206, 240 192 C 238 214, 224 226, 218 236 L 172 236 L 160 222 L 148 236 L 102 236 C 96 226, 82 214, 80 192 Z"
            fill="#ff758f"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          <path d="M 86 202 Q 160 214, 234 202" fill="none" stroke="#fff0f3" strokeWidth="3.5" />
        </g>
      )}

      {pants === "jeans" && (
        <g>
          <path
            d="M 80 192 Q 160 206, 240 192 C 238 214, 222 224, 214 246 L 172 246 L 160 224 L 148 246 L 106 246 C 98 224, 82 214, 80 192 Z"
            fill="#3b5bdb"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Cuffs */}
          <rect x="106" y="238" width="42" height="8" rx="2" fill="#748ffc" stroke={OUTLINE} strokeWidth="3" />
          <rect x="172" y="238" width="42" height="8" rx="2" fill="#748ffc" stroke={OUTLINE} strokeWidth="3" />
        </g>
      )}

      {pants === "skirt" && (
        <g>
          <path
            d="M 80 192 Q 160 206, 240 192 L 244 236 Q 160 248, 76 236 Z"
            fill="#faa2c1"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Pleats */}
          <path
            d="M 114 202 L 106 236 M 142 206 L 140 238 M 178 206 L 180 238 M 206 202 L 214 236"
            stroke="#e64980"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>
      )}

      {pants === "joggers" && (
        <g>
          <path
            d="M 80 192 Q 160 206, 240 192 C 238 214, 220 224, 212 244 L 174 244 L 160 224 L 146 244 L 108 244 C 100 224, 82 214, 80 192 Z"
            fill="#adb5bd"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          <path d="M 155 204 L 153 218 M 165 204 L 167 218" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}

      {pants === "tutu" && (
        <g>
          <path
            d="M 80 192 Q 160 206, 240 192
               Q 256 218, 234 234
               Q 210 226, 194 238
               Q 176 226, 160 240
               Q 144 226, 126 238
               Q 110 226, 86 234
               Q 64 218, 80 192 Z"
            fill="#d0bfff"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          <path d="M 86 196 Q 160 208, 234 196" fill="none" stroke="#9775fa" strokeWidth="5" strokeLinecap="round" />
        </g>
      )}

      {pants === "cargo" && (
        <g>
          <path
            d="M 80 192 Q 160 206, 240 192 C 238 214, 224 226, 220 238 L 170 238 L 160 222 L 150 238 L 100 238 C 96 226, 82 214, 80 192 Z"
            fill="#74b816"
            stroke={OUTLINE}
            strokeWidth={SW}
            strokeLinejoin="round"
          />
          {/* Side cargo pockets */}
          <rect x="96" y="214" width="18" height="14" rx="3" fill="#5c940d" stroke={OUTLINE} strokeWidth="3" />
          <rect x="206" y="214" width="18" height="14" rx="3" fill="#5c940d" stroke={OUTLINE} strokeWidth="3" />
        </g>
      )}
    </g>
  );
}
