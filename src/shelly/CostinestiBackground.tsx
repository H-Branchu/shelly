import type { BackgroundDecorations, TimeOfDay } from "./types";
import "./CostinestiBackground.css";

interface CostinestiBackgroundProps {
  timeOfDay: TimeOfDay;
  decorations?: BackgroundDecorations;
  /** SVG preserveAspectRatio alignment when the scene is cropped (default centred). */
  align?: "xMidYMid" | "xMinYMid" | "xMaxYMid";
}

const DEFAULT_DECORATIONS: BackgroundDecorations = {
  ship: true,
  festivalGate: true,
  townSign: false,
};

const OUTLINE = "#2b1d2e";

export function CostinestiBackground({
  timeOfDay,
  decorations = DEFAULT_DECORATIONS,
  align = "xMidYMid",
}: CostinestiBackgroundProps) {
  const isNight = timeOfDay === "night";
  const isNeonOn = isNight;
  const signShadowDx =
    timeOfDay === "morning" ? 16 : timeOfDay === "sunset" ? -20 : 0;
  const signShadowOpacity = isNight ? 0.28 : 0.36;

  return (
    <div
      className={`costinesti-bg costinesti-tod-${timeOfDay}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 640 420"
        preserveAspectRatio={`${align} slice`}
        className="costinesti-svg"
      >
        <defs>
          {/* Sky gradients per time of day */}
          <linearGradient id="sky-morning" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#8ecae6" />
            <stop offset="55%" stopColor="#ffd6a5" />
            <stop offset="100%" stopColor="#ffcad4" />
          </linearGradient>
          <linearGradient id="sky-day" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#4cc9f0" />
            <stop offset="60%" stopColor="#a8e6ff" />
            <stop offset="100%" stopColor="#e0f7ff" />
          </linearGradient>
          <linearGradient id="sky-sunset" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3c1f6e" />
            <stop offset="42%" stopColor="#d6456b" />
            <stop offset="78%" stopColor="#ff8c42" />
            <stop offset="100%" stopColor="#ffd166" />
          </linearGradient>
          <linearGradient id="sky-night" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0b1026" />
            <stop offset="58%" stopColor="#1b2654" />
            <stop offset="100%" stopColor="#2e3b70" />
          </linearGradient>

          {/* Sea gradients */}
          <linearGradient id="sea-day" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0096c7" />
            <stop offset="100%" stopColor="#48cae4" />
          </linearGradient>
          <linearGradient id="sea-sunset" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#5e2d6e" />
            <stop offset="50%" stopColor="#b5486b" />
            <stop offset="100%" stopColor="#e07a5f" />
          </linearGradient>
          <linearGradient id="sea-night" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0f1c3f" />
            <stop offset="100%" stopColor="#1d3557" />
          </linearGradient>

          {/* Sand gradient */}
          <linearGradient id="sand-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffe5b4" />
            <stop offset="100%" stopColor="#f4c784" />
          </linearGradient>

          {/* Beach Please official neon green & dark navy gradient */}
          <linearGradient id="bp-gate-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#39ff14" />
            <stop offset="50%" stopColor="#9cff7a" />
            <stop offset="100%" stopColor="#39ff14" />
          </linearGradient>

          {/* Realistic soft radial neon light spill (no hard edges) */}
          <radialGradient id="bp-neon-spill" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#39ff14" stopOpacity="0.62" />
            <stop offset="40%" stopColor="#39ff14" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#39ff14" stopOpacity="0" />
          </radialGradient>

          {/* Realistic downward stage spotlight cone */}
          <linearGradient id="bp-spot-cone" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.82" />
            <stop offset="30%" stopColor="#c8ffbe" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#39ff14" stopOpacity="0" />
          </linearGradient>

          {/* Soft light pool reflected onto the sand beneath the gate at night */}
          <radialGradient id="bp-ground-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#73f84c" stopOpacity="0.45" />
            <stop offset="60%" stopColor="#39ff14" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#39ff14" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* SKY */}
        <rect
          width="640"
          height="260"
          fill={`url(#sky-${timeOfDay})`}
          className="costinesti-sky"
        />

        {/* NIGHT STARS */}
        {isNight && (
          <g className="costinesti-stars" fill="#fff9db">
            <circle cx="58" cy="38" r="2" />
            <circle cx="134" cy="24" r="2.5" />
            <circle cx="212" cy="52" r="1.8" />
            <circle cx="308" cy="30" r="2.2" />
            <circle cx="396" cy="46" r="2" />
            <circle cx="478" cy="26" r="2.6" />
            <circle cx="566" cy="48" r="2" />
            <circle cx="604" cy="86" r="1.8" />
            <circle cx="88" cy="82" r="1.6" />
          </g>
        )}

        {/* SUN / MOON */}
        {isNight ? (
          <g className="costinesti-celestial" transform="translate(556 54)">
            <circle cx="0" cy="0" r="34" fill="#fff3bf" opacity="0.2" />
            <path
              d="M -6 -22 A 22 22 0 1 0 18 14 A 17 17 0 1 1 -6 -22 Z"
              fill="#fff3bf"
            />
          </g>
        ) : (
          <g
            className="costinesti-celestial"
            transform={
              timeOfDay === "morning"
                ? "translate(105 112)"
                : timeOfDay === "sunset"
                  ? "translate(534 150)"
                  : "translate(548 58)"
            }
          >
            <circle
              cx="0"
              cy="0"
              r="46"
              fill={timeOfDay === "sunset" ? "#ff922b" : "#ffe066"}
              opacity="0.28"
            />
            <circle
              cx="0"
              cy="0"
              r="26"
              fill={timeOfDay === "sunset" ? "#ff6b6b" : "#ffd43b"}
            />
          </g>
        )}

        {/* FLUFFY CLOUDS */}
        <g
          className="costinesti-clouds"
          fill={
            timeOfDay === "sunset"
              ? "#ffc8dd"
              : isNight
                ? "#3c4b82"
                : "#ffffff"
          }
          opacity={isNight ? 0.5 : 0.85}
        >
          <path d="M 60 66 C 48 66, 44 54, 54 48 C 56 36, 74 32, 86 40 C 98 34, 114 40, 112 52 C 122 54, 120 66, 108 66 Z" />
          <path d="M 350 56 C 340 56, 336 46, 344 42 C 346 32, 360 28, 370 35 C 380 30, 394 36, 392 46 C 400 48, 398 56, 388 56 Z" />
        </g>

        {/* GLIDING SEAGULLS */}
        {!isNight && (
          <g
            className="costinesti-gulls"
            fill="none"
            stroke={timeOfDay === "sunset" ? "#3c1f6e" : "#2b1d2e"}
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.7"
          >
            <path d="M 188 76 Q 196 68, 204 76 Q 212 68, 220 76" />
            <path d="M 244 96 Q 250 90, 256 96 Q 262 90, 268 96" />
            <path d="M 412 88 Q 418 82, 424 88 Q 430 82, 436 88" />
          </g>
        )}

        {/* ANIMATED BLACK SEA */}
        <rect
          y="186"
          width="640"
          height="120"
          fill={
            timeOfDay === "sunset"
              ? "url(#sea-sunset)"
              : isNight
                ? "url(#sea-night)"
                : "url(#sea-day)"
          }
        />

        {/* Sun / Moon shimmer reflection on the Black Sea */}
        <g
          className="costinesti-water-shimmer"
          fill={
            timeOfDay === "sunset"
              ? "#ffd166"
              : isNight
                ? "#e0f2fe"
                : "#fff9db"
          }
          opacity={isNight ? 0.25 : 0.42}
        >
          <rect
            x={timeOfDay === "morning" ? 72 : 496}
            y="194"
            width="64"
            height="4"
            rx="2"
          />
          <rect
            x={timeOfDay === "morning" ? 82 : 508}
            y="204"
            width="44"
            height="3.5"
            rx="1.75"
          />
          <rect
            x={timeOfDay === "morning" ? 88 : 516}
            y="214"
            width="30"
            height="3"
            rx="1.5"
          />
        </g>

        {/* Subtle distant horizon sparkles */}
        <g fill="#ffffff" opacity={isNight ? 0.22 : 0.45}>
          <rect x="64" y="218" width="22" height="2.4" rx="1.2" />
          <rect x="196" y="210" width="28" height="2.4" rx="1.2" />
          <rect x="330" y="220" width="18" height="2.4" rx="1.2" />
          <rect x="576" y="224" width="24" height="2.4" rx="1.2" />
        </g>

        {/* Back wave layer */}
        <path
          className="costinesti-wave wave-back"
          d="M -80 206 Q -40 198, 0 206 T 80 206 T 160 206 T 240 206 T 320 206 T 400 206 T 480 206 T 560 206 T 640 206 T 720 206 L 720 245 L -80 245 Z"
          fill={
            timeOfDay === "sunset"
              ? "#9d3b66"
              : isNight
                ? "#162a52"
                : "#00b4d8"
          }
          opacity="0.6"
        />

        {/* 1. ICONIC EPAVA EVANGELIA (Costinești rusted split cargo shipwreck — on the left so it's always visible) */}
        {decorations.ship && (
          <g className="costinesti-ship" transform="translate(138 152)">
            {/* Stern/rear half tilted slightly left */}
            <g transform="rotate(-3)">
              <path
                d="M -98 54 L -90 22 L -14 20 L -2 40 L -10 56 Z"
                fill="#7c3a2d"
                stroke={OUTLINE}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              {/* Heavy rust patches */}
              <path
                d="M -88 34 L -12 33 M -82 44 L -16 44"
                stroke="#4a1e17"
                strokeWidth="3.5"
                opacity="0.75"
              />
              {/* Iconic tall rusted midship bridge / deckhouse */}
              <rect
                x="-66"
                y="-4"
                width="44"
                height="26"
                rx="2"
                fill="#944736"
                stroke={OUTLINE}
                strokeWidth="2.5"
              />
              <rect
                x="-58"
                y="-14"
                width="28"
                height="11"
                rx="1.5"
                fill="#a85642"
                stroke={OUTLINE}
                strokeWidth="2.2"
              />
              {/* Dark hollow bridge windows */}
              <rect x="-54" y="-10" width="6" height="5" fill="#1e1526" />
              <rect x="-44" y="-10" width="6" height="5" fill="#1e1526" />
              <rect x="-34" y="-10" width="5" height="5" fill="#1e1526" />
              <rect x="-56" y="4" width="7" height="7" fill="#1e1526" opacity="0.8" />
              <rect x="-42" y="4" width="7" height="7" fill="#1e1526" opacity="0.8" />
              {/* Rusted tall smokestack */}
              <path
                d="M -52 -14 L -56 -32 L -42 -32 L -40 -14 Z"
                fill="#5e271d"
                stroke={OUTLINE}
                strokeWidth="2.4"
              />
              {/* Aft cargo mast */}
              <path
                d="M -80 22 L -84 -16 M -84 -10 L -66 2"
                stroke={OUTLINE}
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </g>

            {/* Iconic broken/split forward bow section tilted forward */}
            <g transform="translate(8 2) rotate(7)">
              <path
                d="M -6 42 L 2 18 L 82 14 L 104 28 L 88 54 L -8 54 Z"
                fill="#8b4232"
                stroke={OUTLINE}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              {/* Jagged hull breach / split */}
              <path
                d="M 4 20 L 12 32 L 4 42 L 10 52"
                fill="none"
                stroke="#2b1d2e"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              {/* Rust streaks & anchor hawsehole */}
              <circle cx="80" cy="28" r="4" fill="#2b1d2e" />
              <path
                d="M 16 34 L 88 32"
                stroke="#5c281e"
                strokeWidth="4"
                opacity="0.7"
              />
              {/* Tall forward derrick mast */}
              <path
                d="M 42 16 L 48 -28 M 48 -22 L 74 -4 M 48 -18 L 24 0"
                stroke={OUTLINE}
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </g>
          </g>
        )}

        {/* Mid wave layer (partially covers ship base so it looks sunken!) */}
        <path
          className="costinesti-wave wave-mid"
          d="M -80 232 Q -40 222, 0 232 T 80 232 T 160 232 T 240 232 T 320 232 T 400 232 T 480 232 T 560 232 T 640 232 T 720 232 L 720 286 L -80 286 Z"
          fill={
            timeOfDay === "sunset"
              ? "#c95b71"
              : isNight
                ? "#1f3c6e"
                : "#48cae4"
          }
          opacity="0.82"
        />

        {/* Sea foam crests */}
        <path
          className="costinesti-wave wave-front"
          d="M -80 264 Q -40 256, 0 264 T 80 264 T 160 264 T 240 264 T 320 264 T 400 264 T 480 264 T 560 264 T 640 264 T 720 264"
          fill="none"
          stroke="#ffffff"
          strokeWidth="5"
          strokeLinecap="round"
          opacity={isNight ? 0.35 : 0.72}
        />

        {/* GOLDEN COSTINESTI SANDY BEACH */}
        <path
          d="M 0 266 Q 160 252, 320 264 Q 480 276, 640 260 L 640 420 L 0 420 Z"
          fill="url(#sand-grad)"
        />
        {/* Wet shoreline strip */}
        <path
          d="M 0 266 Q 160 252, 320 264 Q 480 276, 640 260 L 640 274 Q 480 288, 320 276 Q 160 264, 0 278 Z"
          fill="#e2b06b"
          opacity="0.55"
        />
        {/* Sculpted sand dune contours */}
        <path
          d="M -10 318 Q 140 296, 300 316 Q 470 336, 650 306"
          fill="none"
          stroke="#e5b876"
          strokeWidth="3.5"
          opacity="0.55"
        />
        <path
          d="M -10 364 Q 180 344, 360 362 Q 520 378, 650 356"
          fill="none"
          stroke="#dda860"
          strokeWidth="3"
          opacity="0.45"
        />
        {/* Sand texture speckles & beach pebbles */}
        <g fill="#c9934c" opacity="0.5">
          <circle cx="54" cy="296" r="2.2" />
          <circle cx="96" cy="336" r="1.8" />
          <circle cx="142" cy="304" r="2.4" />
          <circle cx="218" cy="348" r="2" />
          <circle cx="274" cy="294" r="1.8" />
          <circle cx="388" cy="308" r="2.2" />
          <circle cx="436" cy="352" r="2.5" />
          <circle cx="512" cy="298" r="1.8" />
          <circle cx="568" cy="342" r="2.2" />
          <circle cx="608" cy="312" r="2" />
        </g>
        {/* Cute beach starfish & tiny scattered shells */}
        <g opacity="0.85">
          {/* Starfish on bottom left */}
          <polygon
            points="92,356 96,365 106,366 98,373 100,382 92,377 84,382 86,373 78,366 88,365"
            fill="#ff758f"
            stroke={OUTLINE}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Tiny spiral shell on right */}
          <ellipse
            cx="542"
            cy="366"
            rx="10"
            ry="7"
            fill="#ffd6e7"
            stroke={OUTLINE}
            strokeWidth="2"
          />
          <path
            d="M 536 366 Q 542 361, 548 366"
            fill="none"
            stroke="#c95a7a"
            strokeWidth="1.6"
          />
          {/* Small smooth beach pebbles */}
          <ellipse cx="482" cy="338" rx="6" ry="3.8" fill="#ced4da" stroke={OUTLINE} strokeWidth="1.6" />
          <ellipse cx="166" cy="378" rx="5.5" ry="3.5" fill="#e9ecef" stroke={OUTLINE} strokeWidth="1.6" />
        </g>

        {/* 2. TALL "BEACH, PLEASE!" FESTIVAL ENTRANCE GATE (offline official bplogo.svg + realistic neon & spotlights at night/morning) */}
        {decorations.festivalGate && (
          <g
            className={`costinesti-festival-gate ${isNeonOn ? "is-neon" : ""}`}
            transform="translate(14 48)"
          >
            {/* Ground cast shadows for the tall festival gate pillars & arch */}
            <g fill="#000000" opacity={signShadowOpacity}>
              <ellipse cx={27 + signShadowDx} cy="268" rx="34" ry="8" />
              <ellipse cx={225 + signShadowDx} cy="268" rx="34" ry="8" />
              <ellipse cx={126 + signShadowDx} cy="272" rx="115" ry="9" opacity="0.55" />
            </g>
            {/* Soft radial ambient neon spill (feathered smoothly to 0%) */}
            {isNeonOn && (
              <>
                <ellipse
                  cx="126"
                  cy="48"
                  rx="185"
                  ry="98"
                  fill="url(#bp-neon-spill)"
                  opacity={isNight ? 1 : 0.48}
                />
                {/* Reflected pool of neon light on the sand beneath the gate */}
                <ellipse
                  cx="126"
                  cy="264"
                  rx="138"
                  ry="22"
                  fill="url(#bp-ground-glow)"
                  opacity={isNight ? 0.95 : 0.35}
                />
              </>
            )}

            {/* Left tall navy & neon-green festival truss pillar */}
            <rect
              x="14"
              y="84"
              width="26"
              height="182"
              rx="3"
              fill="#081631"
              stroke={OUTLINE}
              strokeWidth="3.5"
            />
            <path
              d="M 16 96 L 38 118 M 38 96 L 16 118 M 16 132 L 38 154 M 38 132 L 16 154 M 16 168 L 38 190 M 38 168 L 16 190 M 16 204 L 38 226 M 38 204 L 16 226 M 16 240 L 38 260 M 38 240 L 16 260"
              stroke="#39ff14"
              strokeWidth="2.4"
              opacity={isNeonOn ? 0.9 : 0.72}
            />

            {/* Right tall navy & neon-green festival truss pillar */}
            <rect
              x="212"
              y="84"
              width="26"
              height="182"
              rx="3"
              fill="#081631"
              stroke={OUTLINE}
              strokeWidth="3.5"
            />
            <path
              d="M 214 96 L 236 118 M 236 96 L 214 118 M 214 132 L 236 154 M 236 132 L 214 154 M 214 168 L 236 190 M 236 168 L 214 190 M 214 204 L 236 226 M 236 204 L 214 226 M 214 240 L 236 260 M 236 240 L 214 260"
              stroke="#39ff14"
              strokeWidth="2.4"
              opacity={isNeonOn ? 0.9 : 0.72}
            />

            {/* Tall overhead festival arch sign */}
            <rect
              x="0"
              y="4"
              width="252"
              height="88"
              rx="12"
              fill="#081631"
              stroke={OUTLINE}
              strokeWidth="4"
            />

            {/* Realistic 3-layer neon glass tube border (outer bloom + neon gas + white-hot core) */}
            {isNeonOn && (
              <rect
                x="5"
                y="9"
                width="242"
                height="78"
                rx="8"
                fill="none"
                stroke="#39ff14"
                strokeWidth="9"
                opacity={isNight ? 0.28 : 0.16}
              />
            )}
            <rect
              x="5"
              y="9"
              width="242"
              height="78"
              rx="8"
              fill="none"
              stroke="url(#bp-gate-grad)"
              strokeWidth="3.6"
            />
            {isNeonOn && (
              <rect
                x="5"
                y="9"
                width="242"
                height="78"
                rx="8"
                fill="none"
                stroke="#f2fff2"
                strokeWidth="1.2"
                opacity={isNight ? 0.95 : 0.65}
              />
            )}

            {/* Offline official Beach, Please! SVG logo */}
            <image
              href="/bplogo.svg"
              x="26"
              y="-48"
              width="200"
              height="200"
              preserveAspectRatio="xMidYMid meet"
              className={`costinesti-bp-logo ${isNeonOn ? "is-neon" : ""}`}
            />

            {/* Top stage floodlight fixtures + realistic downward light cones & bright lamp sources */}
            <g>
              <rect x="44" y="-4" width="16" height="9" rx="2" fill="#1e2436" stroke={OUTLINE} strokeWidth="2" />
              <rect x="118" y="-4" width="16" height="9" rx="2" fill="#1e2436" stroke={OUTLINE} strokeWidth="2" />
              <rect x="192" y="-4" width="16" height="9" rx="2" fill="#1e2436" stroke={OUTLINE} strokeWidth="2" />
              {isNeonOn && (
                <g opacity={isNight ? 1 : 0.48}>
                  {/* Volumetric spotlight beams illuminating the sign & below */}
                  <polygon points="46,5 58,5 96,112 8,112" fill="url(#bp-spot-cone)" />
                  <polygon points="120,5 132,5 170,112 82,112" fill="url(#bp-spot-cone)" />
                  <polygon points="194,5 206,5 244,112 156,112" fill="url(#bp-spot-cone)" />
                  {/* Bright lamp bulb cores + lens glow */}
                  <circle cx="52" cy="5" r="10" fill="#73f84c" opacity="0.35" />
                  <circle cx="126" cy="5" r="10" fill="#73f84c" opacity="0.35" />
                  <circle cx="200" cy="5" r="10" fill="#73f84c" opacity="0.35" />
                  <ellipse cx="52" cy="5" rx="6" ry="2.6" fill="#ffffff" />
                  <ellipse cx="126" cy="5" rx="6" ry="2.6" fill="#ffffff" />
                  <ellipse cx="200" cy="5" rx="6" ry="2.6" fill="#ffffff" />
                </g>
              )}
            </g>
          </g>
        )}

        {/* 3. ROMANIAN TOWN-ENTRY SIGN (yellow top w/ 50 limit & skyline + white bottom saying "BEACH, PLEASE!" + subtle festival stickers) */}
        {decorations.townSign && (
          <g className="costinesti-town-sign" transform="translate(446 92)">
            {/* Ground cast shadows for the two steel poles & sign */}
            <g fill="#000000" opacity={signShadowOpacity}>
              <ellipse cx={30 + signShadowDx} cy="248" rx="22" ry="6" />
              <ellipse cx={145 + signShadowDx} cy="248" rx="22" ry="6" />
              <ellipse cx={87 + signShadowDx} cy="250" rx="74" ry="7" opacity="0.45" />
            </g>
            {/* Two tall galvanized steel poles */}
            <rect
              x="26"
              y="112"
              width="7"
              height="136"
              fill="#b8c0c8"
              stroke="#495057"
              strokeWidth="1.8"
            />
            <rect
              x="141"
              y="112"
              width="7"
              height="136"
              fill="#b8c0c8"
              stroke="#495057"
              strokeWidth="1.8"
            />

            {/* TOP YELLOW PANEL: Speed limit 50 + built-up skyline */}
            <rect
              x="0"
              y="0"
              width="174"
              height="62"
              rx="6"
              fill="#ffd400"
              stroke="#111111"
              strokeWidth="3"
            />
            <rect
              x="5"
              y="5"
              width="164"
              height="52"
              rx="3"
              fill="none"
              stroke="#111111"
              strokeWidth="2.2"
            />
            {/* Speed limit 50 circle */}
            <circle
              cx="34"
              cy="31"
              r="18"
              fill="#ffffff"
              stroke="#d90429"
              strokeWidth="5"
            />
            <text
              x="34"
              y="36.5"
              textAnchor="middle"
              fontSize="15.5"
              fontWeight="900"
              fill="#111111"
              fontFamily="Arial, Helvetica, sans-serif"
            >
              50
            </text>
            {/* Black built-up area skyline */}
            <g fill="#111111">
              <path d="M 64 49 L 64 33 L 73 24 L 82 33 L 82 49 Z" />
              <rect x="86" y="18" width="20" height="31" />
              <path d="M 110 49 L 110 27 L 115 16 L 120 27 L 120 49 Z" />
              <path d="M 124 49 L 124 31 L 134 22 L 144 31 L 144 49 Z" />
              <rect x="147" y="25" width="14" height="24" />
              <rect x="60" y="47" width="104" height="2.5" />
            </g>
            {/* Tiny yellow window cutouts */}
            <g fill="#ffd400">
              <rect x="90" y="23" width="3.5" height="4" />
              <rect x="98" y="23" width="3.5" height="4" />
              <rect x="90" y="31" width="3.5" height="4" />
              <rect x="98" y="31" width="3.5" height="4" />
              <rect x="151" y="30" width="3" height="3.5" />
              <rect x="155.5" y="30" width="3" height="3.5" />
            </g>

            {/* BOTTOM WHITE PANEL: "BEACH, PLEASE!" */}
            <rect
              x="0"
              y="66"
              width="174"
              height="48"
              rx="6"
              fill="#ffffff"
              stroke="#111111"
              strokeWidth="3"
            />
            <rect
              x="5"
              y="71"
              width="164"
              height="38"
              rx="3"
              fill="none"
              stroke="#111111"
              strokeWidth="2.4"
            />
            <text
              x="87"
              y="96"
              textAnchor="middle"
              fontSize="15.5"
              fontWeight="900"
              letterSpacing="0.3"
              fill="#111111"
              fontFamily="Arial, Helvetica, sans-serif"
            >
              BEACH, PLEASE!
            </text>

            {/* Subtle real-life festival stickers on the edges & poles (keeping text 100% readable) */}
            <g opacity="0.88">
              {/* Top-right neon green sticker */}
              <rect
                x="148"
                y="2"
                width="20"
                height="11"
                rx="2"
                transform="rotate(14 158 7)"
                fill="#39ff14"
                stroke="#111111"
                strokeWidth="1.2"
              />
              {/* Bottom-left pink circle sticker */}
              <circle
                cx="11"
                cy="106"
                r="6.5"
                fill="#ff2a85"
                stroke="#111111"
                strokeWidth="1.2"
              />
              {/* Bottom-right tilted cyan sticker */}
              <rect
                x="150"
                y="100"
                width="18"
                height="9"
                rx="2"
                transform="rotate(-12 159 104)"
                fill="#00e5ff"
                stroke="#111111"
                strokeWidth="1.2"
              />
              {/* Small purple sticker on top-left corner */}
              <rect
                x="4"
                y="5"
                width="14"
                height="8"
                rx="2"
                transform="rotate(-16 11 9)"
                fill="#7048e8"
                stroke="#111111"
                strokeWidth="1.1"
              />
              {/* Tiny yellow sticker on left pole */}
              <rect
                x="23"
                y="128"
                width="12"
                height="16"
                rx="2"
                transform="rotate(6 29 136)"
                fill="#ffe066"
                stroke="#111111"
                strokeWidth="1.1"
              />
              {/* Tiny orange sticker on right pole */}
              <rect
                x="139"
                y="148"
                width="11"
                height="14"
                rx="2"
                transform="rotate(-8 144 155)"
                fill="#ff6b00"
                stroke="#111111"
                strokeWidth="1.1"
              />
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}

/**
 * Additive light layer rendered ABOVE the night/morning atmospheric tint overlay
 * so the neon gate and stage spotlights stay genuinely bright in the dark.
 */
export function CostinestiNightLightsOverlay({
  timeOfDay,
  decorations = DEFAULT_DECORATIONS,
  align = "xMidYMid",
}: CostinestiBackgroundProps) {
  const isNight = timeOfDay === "night";
  if (!isNight || !decorations.festivalGate) return null;

  return (
    <div className="costinesti-lights-layer" aria-hidden="true">
      <svg
        viewBox="0 0 640 420"
        preserveAspectRatio={`${align} slice`}
        className="costinesti-svg"
      >
        <defs>
          <radialGradient id="bp-top-spill" cx="50%" cy="50%" r="50%">
            <stop
              offset="0%"
              stopColor="#80ff66"
              stopOpacity={isNight ? 0.68 : 0.3}
            />
            <stop
              offset="45%"
              stopColor="#39ff14"
              stopOpacity={isNight ? 0.28 : 0.12}
            />
            <stop offset="100%" stopColor="#39ff14" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="bp-top-beam" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop
              offset="0%"
              stopColor="#ffffff"
              stopOpacity={isNight ? 0.92 : 0.42}
            />
            <stop
              offset="35%"
              stopColor="#9cff7a"
              stopOpacity={isNight ? 0.38 : 0.14}
            />
            <stop offset="100%" stopColor="#39ff14" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="bp-top-ground" cx="50%" cy="50%" r="50%">
            <stop
              offset="0%"
              stopColor="#9cff7a"
              stopOpacity={isNight ? 0.55 : 0.22}
            />
            <stop
              offset="60%"
              stopColor="#39ff14"
              stopOpacity={isNight ? 0.18 : 0.06}
            />
            <stop offset="100%" stopColor="#39ff14" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g transform="translate(14 48)">
          {/* Bright ambient neon bloom above night tint */}
          <ellipse cx="126" cy="48" rx="190" ry="102" fill="url(#bp-top-spill)" />

          {/* Glowing neon tube border above night tint */}
          <rect
            x="5"
            y="9"
            width="242"
            height="78"
            rx="8"
            fill="none"
            stroke="#39ff14"
            strokeWidth="7"
            opacity={isNight ? 0.5 : 0.22}
          />
          <rect
            x="5"
            y="9"
            width="242"
            height="78"
            rx="8"
            fill="none"
            stroke="#f2fff2"
            strokeWidth="2.2"
            opacity={isNight ? 0.98 : 0.55}
          />

          {/* Volumetric stage floodlight cones */}
          <polygon points="46,5 58,5 100,124 4,124" fill="url(#bp-top-beam)" />
          <polygon points="120,5 132,5 174,124 78,124" fill="url(#bp-top-beam)" />
          <polygon points="194,5 206,5 248,124 152,124" fill="url(#bp-top-beam)" />

          {/* White-hot spotlight bulbs */}
          <circle cx="52" cy="5" r="14" fill="url(#bp-top-spill)" />
          <circle cx="126" cy="5" r="14" fill="url(#bp-top-spill)" />
          <circle cx="200" cy="5" r="14" fill="url(#bp-top-spill)" />
          <ellipse cx="52" cy="5" rx="6.5" ry="3" fill="#ffffff" />
          <ellipse cx="126" cy="5" rx="6.5" ry="3" fill="#ffffff" />
          <ellipse cx="200" cy="5" rx="6.5" ry="3" fill="#ffffff" />

          {/* Illuminated neon pool on the sand */}
          <ellipse cx="126" cy="264" rx="142" ry="24" fill="url(#bp-top-ground)" />
        </g>
      </svg>
    </div>
  );
}
