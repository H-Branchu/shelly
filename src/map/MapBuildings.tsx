import type { CrewMeetupPin, CrewMemberLocation } from "../api";
import type { EditionPlace, ServicePoi } from "./festivalData";

const INK = "#2b1d2e";

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function SelectRing({ r, active }: { r: number; active: boolean }) {
  if (!active) return null;
  return (
    <circle
      cy="-12"
      r={r}
      fill="none"
      stroke={INK}
      strokeWidth="3.2"
      strokeDasharray="6 4"
    />
  );
}

function FavoriteBadge({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="7.5" fill="#ffe066" stroke={INK} strokeWidth="2" />
      <path
        d="M 0 -4.3 L 1.3 -1.5 L 4.4 -1.1 L 2.1 1.1 L 2.7 4.2 L 0 2.7 L -2.7 4.2 L -2.1 1.1 L -4.4 -1.1 L -1.3 -1.5 Z"
        fill={INK}
      />
    </g>
  );
}

function RoofNumberBadge({
  num,
  y,
  fill,
}: {
  num: number;
  y: number;
  fill: string;
}) {
  return (
    <g transform={`translate(0 ${y})`}>
      <circle r="9.5" fill={fill} stroke={INK} strokeWidth="2.2" />
      <text
        y="0.5"
        textAnchor="middle"
        dominantBaseline="central"
        fill={INK}
        fontSize={num > 9 ? "8.5" : "9.5"}
        fontWeight="900"
        pointerEvents="none"
      >
        {num}
      </text>
    </g>
  );
}

type PlaceIconKind =
  | "burger"
  | "pizza"
  | "noodle"
  | "grill"
  | "fries"
  | "wrap"
  | "seafood"
  | "sweet"
  | "drinks"
  | "tattoo"
  | "barber"
  | "merch"
  | "media"
  | "beauty"
  | "bank"
  | "tech"
  | "snack"
  | "basketball"
  | "skate"
  | "boxing"
  | "pavilion";

function getPlaceIconKind(place: EditionPlace): PlaceIconKind {
  const n = place.name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (place.category === "restaurant") {
    if (n.includes("pizza")) return "pizza";
    if (n.includes("burgr") || n.includes("burger")) return "burger";
    if (n.includes("bao") || n.includes("noodle")) return "noodle";
    if (n.includes("cartof")) return "fries";
    if (n.includes("shaorm")) return "wrap";
    if (n.includes("pescar")) return "seafood";
    if (n.includes("waffle") || n.includes("donut") || n.includes("churos")) return "sweet";
    return "grill";
  }

  if (place.category === "fun") {
    if (n.includes("basketball")) return "basketball";
    if (n.includes("skate")) return "skate";
    if (n.includes("box")) return "boxing";
    return "pavilion";
  }

  if (place.category === "experience") {
    if (n.includes("tattoo")) return "tattoo";
    if (n.includes("barber")) return "barber";
    if (n.includes("cola") || n.includes("sprite") || n.includes("fanta") || n.includes("tuborg") || n.includes("fresh") || n.includes("corso")) {
      return "drinks";
    }
    if (n.includes("kiss fm") || n.includes("tiktok") || n.includes("livestream") || n.includes("voyo") || n.includes("records")) {
      return "media";
    }
    if (n.includes("merch") || n.includes("clothing") || n.includes("capo")) return "merch";
    if (n.includes("oriflame") || n.includes("shoulders") || n.includes("spice") || n.includes("henkel")) {
      return "beauty";
    }
    if (n.includes("banca")) return "bank";
    if (n.includes("hama") || n.includes("skullcandy") || n.includes("contakt")) return "tech";
    if (n.includes("takis") || n.includes("alka")) return "snack";
  }

  return "pavilion";
}

function CornerNumberPill({ num, x, y }: { num: number; x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="6.2" fill="#fffaf5" stroke={INK} strokeWidth="1.6" />
      <text
        y="0.4"
        textAnchor="middle"
        dominantBaseline="central"
        fill={INK}
        fontSize={num > 9 ? "6.2" : "7"}
        fontWeight="900"
        pointerEvents="none"
      >
        {num}
      </text>
    </g>
  );
}

function PlaceTypeBadge({ kind, y }: { kind: PlaceIconKind; y: number }) {
  return (
    <g transform={`translate(0 ${y})`} pointerEvents="none">
      <circle r="10.2" fill="#ffffff" stroke={INK} strokeWidth="2.1" />
      {kind === "burger" && (
        <g>
          <path d="M -5.5 -1 Q 0 -6.5 5.5 -1 Z" fill="#f4a261" stroke={INK} strokeWidth="1.2" />
          <rect x="-5.8" y="-0.8" width="11.6" height="2.4" rx="1" fill="#7c2d12" />
          <path d="M -5 2 L 5 2 Q 5 5 -5 5 Z" fill="#f4a261" stroke={INK} strokeWidth="1.1" />
        </g>
      )}
      {kind === "pizza" && (
        <g>
          <path d="M -5 -4.5 Q 0 -6.5 5 -4.5 L 0 5.5 Z" fill="#ffd43b" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          <circle cx="-1" cy="-2" r="1.1" fill="#dc2626" />
          <circle cx="1.5" cy="0.5" r="1" fill="#dc2626" />
        </g>
      )}
      {kind === "noodle" && (
        <g>
          <path d="M -5.5 -0.5 H 5.5 Q 4.5 5 0 5 Q -4.5 5 -5.5 -0.5 Z" fill="#ef4444" stroke={INK} strokeWidth="1.2" />
          <line x1="-2" y1="-1" x2="4.5" y2="-5.5" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
          <line x1="-4" y1="-1" x2="1.5" y2="-5.5" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
        </g>
      )}
      {kind === "grill" && (
        <path
          d="M 0 -5.5 C 3 -2.5, 4.5 0, 4 2.5 A 4 3.5 0 0 1 -4 2.5 C -4.5 0, -2.5 -2.5, 0 -5.5 Z"
          fill="#ea580c"
          stroke={INK}
          strokeWidth="1.2"
        />
      )}
      {kind === "fries" && (
        <g>
          <rect x="-3.5" y="-5" width="2" height="5" fill="#ffd43b" stroke={INK} strokeWidth="0.9" />
          <rect x="-0.5" y="-5.8" width="2" height="5.8" fill="#ffd43b" stroke={INK} strokeWidth="0.9" />
          <rect x="2.2" y="-4.5" width="1.8" height="4.5" fill="#ffd43b" stroke={INK} strokeWidth="0.9" />
          <path d="M -4.8 -1 H 4.8 L 3.5 5 H -3.5 Z" fill="#dc2626" stroke={INK} strokeWidth="1.1" />
        </g>
      )}
      {kind === "wrap" && (
        <g transform="rotate(-25)">
          <rect x="-2.6" y="-5.5" width="5.2" height="11" rx="2.4" fill="#f6d5a0" stroke={INK} strokeWidth="1.3" />
          <line x1="-2" y1="0" x2="2" y2="1" stroke="#dc2626" strokeWidth="1.3" />
        </g>
      )}
      {kind === "seafood" && (
        <g>
          <path d="M -5 0 Q 0 -4.5 4.5 0 Q 0 4.5 -5 0 Z" fill="#0284c7" stroke={INK} strokeWidth="1.2" />
          <polygon points="4.2,0 6.5,-2.5 6.5,2.5" fill="#0284c7" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
        </g>
      )}
      {kind === "sweet" && (
        <g>
          <circle r="4.6" fill="#ff94ae" stroke={INK} strokeWidth="1.3" />
          <circle r="1.6" fill="#ffffff" stroke={INK} strokeWidth="1" />
        </g>
      )}
      {kind === "drinks" && (
        <g>
          <path d="M -3.5 -3.5 H 3.5 L 2.5 5 H -2.5 Z" fill="#38bdf8" stroke={INK} strokeWidth="1.2" />
          <line x1="0.5" y1="-3.5" x2="3.5" y2="-6" stroke="#dc2626" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}
      {kind === "tattoo" && (
        <path d="M 1 -5.5 L -3.5 0.5 H 0.5 L -1 5.5 L 4 -0.5 H 0 Z" fill={INK} />
      )}
      {kind === "barber" && (
        <g>
          <circle cx="-2.8" cy="3" r="2" fill="none" stroke={INK} strokeWidth="1.4" />
          <circle cx="2.8" cy="3" r="2" fill="none" stroke={INK} strokeWidth="1.4" />
          <line x1="-1.5" y1="1.5" x2="3" y2="-5" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
          <line x1="1.5" y1="1.5" x2="-3" y2="-5" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        </g>
      )}
      {kind === "merch" && (
        <path
          d="M -5 -3 L -2.5 -4.8 L 0 -3.2 L 2.5 -4.8 L 5 -3 L 3.8 -0.5 L 3 -1 V 5 H -3 V -1 L -3.8 -0.5 Z"
          fill="#c8a2f2"
          stroke={INK}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      )}
      {kind === "media" && (
        <g>
          <rect x="-5" y="-3.8" width="10" height="7.6" rx="1.8" fill="#5f3dc4" stroke={INK} strokeWidth="1.2" />
          <polygon points="-1.5,-2 2.8,0 -1.5,2" fill="#ffffff" />
        </g>
      )}
      {kind === "beauty" && (
        <path
          d="M 0 -5.5 L 1.4 -1.4 L 5.5 0 L 1.4 1.4 L 0 5.5 L -1.4 1.4 L -5.5 0 L -1.4 -1.4 Z"
          fill="#e98dc0"
          stroke={INK}
          strokeWidth="1.1"
        />
      )}
      {kind === "bank" && (
        <g>
          <rect x="-5" y="-3.5" width="10" height="7" rx="1.4" fill="#ffe066" stroke={INK} strokeWidth="1.2" />
          <line x1="-5" y1="-1" x2="5" y2="-1" stroke={INK} strokeWidth="1.4" />
        </g>
      )}
      {kind === "tech" && (
        <g>
          <path d="M -4.2 1 A 4.2 4.5 0 0 1 4.2 1" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
          <rect x="-5.4" y="0" width="2.4" height="4.5" rx="1" fill="#5f3dc4" stroke={INK} strokeWidth="1" />
          <rect x="3" y="0" width="2.4" height="4.5" rx="1" fill="#5f3dc4" stroke={INK} strokeWidth="1" />
        </g>
      )}
      {kind === "snack" && (
        <polygon points="0,-5 4.8,4.2 -4.8,4.2" fill="#ff922b" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      )}
      {kind === "basketball" && (
        <g>
          <circle r="5" fill="#ea580c" stroke={INK} strokeWidth="1.3" />
          <path d="M -5 0 H 5 M 0 -5 V 5" stroke={INK} strokeWidth="1" />
        </g>
      )}
      {kind === "skate" && (
        <g>
          <path d="M -5.2 -2.5 Q -5.2 4.2 0 4.2 Q 5.2 4.2 5.2 -2.5" fill="none" stroke="#ea580c" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="-6" y1="4.8" x2="6" y2="4.8" stroke={INK} strokeWidth="1.3" />
        </g>
      )}
      {kind === "boxing" && (
        <g>
          <circle cx="0" cy="-0.8" r="4.5" fill="#dc2626" stroke={INK} strokeWidth="1.3" />
          <rect x="-2.6" y="2.8" width="5.2" height="2.6" rx="0.8" fill="#ffffff" stroke={INK} strokeWidth="1.1" />
        </g>
      )}
      {kind === "pavilion" && (
        <path
          d="M 0 -4.8 L 1.4 -1.4 L 5 -0.8 L 2.2 1.6 L 3 5 L 0 3.2 L -3 5 L -2.2 1.6 L -5 -0.8 L -1.4 -1.4 Z"
          fill="#c8a2f2"
          stroke={INK}
          strokeWidth="1.1"
        />
      )}
    </g>
  );
}

/** World-space ground crowd/stage footprint rendered beneath stage buildings. */
export function StageFootprint({
  place,
  selected,
}: {
  place: EditionPlace;
  selected: boolean;
}) {
  const isMain = place.legendNumber === 1;
  const isMajor = place.legendNumber <= 3;

  if (isMain) {
    return (
      <g pointerEvents="none">
        <rect
          x="-40"
          y="-27"
          width="80"
          height="54"
          rx="16"
          fill="#e98dc0"
          fillOpacity={selected ? 0.34 : 0.22}
          stroke={selected ? INK : "#a63a79"}
          strokeWidth={selected ? 2 : 1.4}
          strokeDasharray={selected ? undefined : "4 3"}
        />
        <rect
          x="-24"
          y="-18"
          width="48"
          height="16"
          rx="4"
          fill="#a63a79"
          fillOpacity="0.18"
          stroke="#a63a79"
          strokeWidth="1"
        />
      </g>
    );
  }

  if (isMajor) {
    return (
      <g pointerEvents="none">
        <rect
          x="-28"
          y="-20"
          width="56"
          height="40"
          rx="13"
          fill="#e98dc0"
          fillOpacity={selected ? 0.32 : 0.2}
          stroke={selected ? INK : "#a63a79"}
          strokeWidth={selected ? 1.8 : 1.3}
          strokeDasharray={selected ? undefined : "4 3"}
        />
        <rect
          x="-18"
          y="-14"
          width="36"
          height="12"
          rx="3"
          fill="#a63a79"
          fillOpacity="0.16"
        />
      </g>
    );
  }

  return (
    <circle
      r="19"
      fill="#e98dc0"
      fillOpacity={selected ? 0.28 : 0.16}
      stroke={selected ? INK : "#a63a79"}
      strokeWidth={selected ? 1.6 : 1.1}
      strokeDasharray={selected ? undefined : "3 3"}
      pointerEvents="none"
    />
  );
}

/** Miniature architectural building for each of the 72 festival edition places. */
export function EditionBuilding({
  place,
  selected,
  favorite,
  scale,
  onSelect,
}: {
  place: EditionPlace;
  selected: boolean;
  favorite: boolean;
  scale: number;
  onSelect: () => void;
}) {
  const isMainStage = place.category === "stage" && place.legendNumber === 1;
  const isMajorStage = place.category === "stage" && place.legendNumber <= 3;
  const isFerris = place.category === "fun" && place.name.toLowerCase().includes("ferris");
  const iconKind = getPlaceIconKind(place);
  const effectiveScale =
    place.category === "stage"
      ? scale * (isMainStage ? 1.6 : isMajorStage ? 1.4 : 1.18)
      : scale;

  return (
    <g
      data-marker="edition"
      className={`fmap-marker ${selected ? "is-selected" : ""}`}
      transform={`scale(${effectiveScale})`}
      onClick={onSelect}
    >
      {/* Generous invisible hit area for effortless finger/mouse clicking */}
      <circle cy="-12" r={isMajorStage ? 38 : 34} fill="transparent" />
      <SelectRing r={isMajorStage ? 34 : 28} active={selected} />

      {/* Ground shadow */}
      <ellipse cx="0" cy="7" rx={isMajorStage ? 27 : 21} ry="6.5" fill={INK} opacity="0.16" />

      {place.category === "stage" && isMajorStage && (
        <g>
          {/* Grand stage deck */}
          <rect
            x="-26"
            y="-4"
            width="52"
            height="12"
            rx="3"
            fill="#4d3752"
            stroke={INK}
            strokeWidth="2.4"
          />
          {/* Speaker stacks */}
          <rect x="-25" y="-22" width="8" height="20" rx="2" fill="#2b1d2e" />
          <circle cx="-21" cy="-16" r="2.2" fill="#ffe066" />
          <circle cx="-21" cy="-9" r="2.5" fill="#ff94ae" />
          <rect x="17" y="-22" width="8" height="20" rx="2" fill="#2b1d2e" />
          <circle cx="21" cy="-16" r="2.2" fill="#ffe066" />
          <circle cx="21" cy="-9" r="2.5" fill="#ff94ae" />
          {/* Stage backdrop */}
          <rect
            x="-17"
            y="-22"
            width="34"
            height="18"
            fill="#2b1d2e"
            stroke={INK}
            strokeWidth="2"
          />
          {/* Light beams inside stage */}
          <polygon points="-13,-20 -3,-4 -15,-4" fill="#ffe066" opacity="0.32" />
          <polygon points="13,-20 15,-4 3,-4" fill="#76d6c2" opacity="0.32" />
          {/* Arched festival canopy roof */}
          <path
            d="M -28 -21 Q 0 -41 28 -21 L 24 -17 Q 0 -32 -24 -17 Z"
            fill="#e98dc0"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M -25 -21 Q 0 -36 25 -21 L 19 -21 Q 0 -29 -19 -21 Z"
            fill="#ffbfd9"
          />
          <RoofNumberBadge num={place.legendNumber} y={-28} fill="#ffffff" />
          {favorite && <FavoriteBadge x={21} y={-32} />}
        </g>
      )}

      {place.category === "stage" && !isMajorStage && (
        <g>
          {/* DJ / Music spot booth */}
          <rect
            x="-19"
            y="-15"
            width="38"
            height="21"
            rx="3"
            fill="#3e2a42"
            stroke={INK}
            strokeWidth="2.3"
          />
          <rect x="-15" y="-12" width="6" height="14" rx="1.5" fill="#1e1320" />
          <rect x="9" y="-12" width="6" height="14" rx="1.5" fill="#1e1320" />
          <rect x="-8" y="-3" width="16" height="6" rx="1.5" fill="#ff94ae" stroke={INK} strokeWidth="1.5" />
          {/* Pitched canopy roof */}
          <path
            d="M -22 -14 L 0 -28 L 22 -14 Z"
            fill="#e98dc0"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <RoofNumberBadge num={place.legendNumber} y={-22} fill="#ffffff" />
          {favorite && <FavoriteBadge x={17} y={-25} />}
        </g>
      )}

      {place.category === "restaurant" && (
        <g>
          {/* Kiosk body */}
          <rect
            x="-18"
            y="-14"
            width="36"
            height="20"
            rx="3"
            fill="#fff5e6"
            stroke={INK}
            strokeWidth="2.3"
          />
          {/* Dark service window & wooden counter */}
          <rect x="-13" y="-11" width="26" height="10" rx="2" fill="#2b1d2e" />
          <rect
            x="-20"
            y="-2"
            width="40"
            height="5"
            rx="2"
            fill="#f4a261"
            stroke={INK}
            strokeWidth="1.8"
          />
          {/* Striped awning roof */}
          <path
            d="M -21 -14 L -15 -26 L 15 -26 L 21 -14 Z"
            fill="#76d6c2"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path d="M -9 -26 L -11 -14 L -4 -14 L -3 -26 Z" fill="#ffffff" />
          <path d="M 3 -26 L 4 -14 L 11 -14 L 9 -26 Z" fill="#ffffff" />
          <path
            d="M -21 -14 L -15 -26 L 15 -26 L 21 -14 Z"
            fill="none"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <PlaceTypeBadge kind={iconKind} y={-23} />
          <CornerNumberPill num={place.legendNumber} x={-16} y={-25} />
          {favorite && <FavoriteBadge x={17} y={-26} />}
        </g>
      )}

      {place.category === "experience" && (
        <g>
          {/* Pavilion walls */}
          <rect
            x="-17"
            y="-15"
            width="34"
            height="21"
            rx="3"
            fill="#ece4ff"
            stroke={INK}
            strokeWidth="2.3"
          />
          {/* Arched entrance */}
          <path
            d="M -6 6 L -6 -4 Q 0 -10 6 -4 L 6 6 Z"
            fill="#5f3dc4"
            stroke={INK}
            strokeWidth="1.8"
          />
          {/* Peaked tent roof + pennant */}
          <line x1="0" y1="-29" x2="0" y2="-36" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="0,-36 10,-33 0,-30" fill="#ff94ae" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path
            d="M -21 -14 L 0 -30 L 21 -14 Z"
            fill="#c8a2f2"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <PlaceTypeBadge kind={iconKind} y={-19} />
          <CornerNumberPill num={place.legendNumber} x={-16} y={-23} />
          {favorite && <FavoriteBadge x={16} y={-26} />}
        </g>
      )}

      {place.category === "fun" && isFerris && (
        <g>
          {/* A-frame support legs */}
          <path
            d="M -12 6 L 0 -16 L 12 6"
            fill="none"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Spokes */}
          <line x1="-17" y1="-16" x2="17" y2="-16" stroke="#c97a40" strokeWidth="2" />
          <line x1="0" y1="-33" x2="0" y2="1" stroke="#c97a40" strokeWidth="2" />
          <line x1="-12" y1="-28" x2="12" y2="-4" stroke="#c97a40" strokeWidth="2" />
          <line x1="12" y1="-28" x2="-12" y2="-4" stroke="#c97a40" strokeWidth="2" />
          {/* Wheel rim */}
          <circle cx="0" cy="-16" r="18" fill="none" stroke={INK} strokeWidth="4.2" />
          <circle cx="0" cy="-16" r="18" fill="none" stroke="#f1c66f" strokeWidth="2.4" />
          {/* Gondolas */}
          <circle cx="0" cy="-34" r="3.8" fill="#ff94ae" stroke={INK} strokeWidth="1.6" />
          <circle cx="18" cy="-16" r="3.8" fill="#76d6c2" stroke={INK} strokeWidth="1.6" />
          <circle cx="-18" cy="-16" r="3.8" fill="#c8a2f2" stroke={INK} strokeWidth="1.6" />
          <circle cx="12" cy="-4" r="3.8" fill="#ffe066" stroke={INK} strokeWidth="1.6" />
          <circle cx="-12" cy="-4" r="3.8" fill="#ffe066" stroke={INK} strokeWidth="1.6" />
          <RoofNumberBadge num={place.legendNumber} y={-16} fill="#f1c66f" />
          {favorite && <FavoriteBadge x={16} y={-32} />}
        </g>
      )}

      {place.category === "fun" && !isFerris && (
        <g>
          {/* Fun arena pavilion */}
          <rect
            x="-18"
            y="-14"
            width="36"
            height="20"
            rx="3"
            fill="#fff3c4"
            stroke={INK}
            strokeWidth="2.3"
          />
          <rect x="-8" y="-5" width="16" height="11" rx="2" fill="#2b1d2e" />
          <path
            d="M -21 -14 L -12 -27 L 12 -27 L 21 -14 Z"
            fill="#f1c66f"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <PlaceTypeBadge kind={iconKind} y={-22} />
          <CornerNumberPill num={place.legendNumber} x={-16} y={-25} />
          {favorite && <FavoriteBadge x={17} y={-26} />}
        </g>
      )}

      <title>{place.name}</title>
    </g>
  );
}

/** Architectural Water Hydration Kiosk & Medical First-Aid Tent buildings. */
export function ServiceBuilding({
  poi,
  label,
  selected,
  favorite,
  scale,
  onSelect,
}: {
  poi: ServicePoi;
  label: string;
  selected: boolean;
  favorite: boolean;
  scale: number;
  onSelect: () => void;
}) {
  const isMedical = poi.category === "medical";

  return (
    <g
      data-marker="service"
      className={`fmap-marker ${selected ? "is-selected" : ""}`}
      transform={`scale(${scale})`}
      onClick={onSelect}
    >
      <circle cy="-12" r="34" fill="transparent" />
      <SelectRing r={31} active={selected} />

      {isMedical && (
        <circle cy="-10" r="29" fill="#ef4444" opacity="0.16" />
      )}
      <ellipse cx="0" cy="7" rx="23" ry="6.5" fill={INK} opacity="0.18" />

      {isMedical ? (
        <g>
          {/* White medical tent body */}
          <rect
            x="-21"
            y="-14"
            width="42"
            height="20"
            rx="3"
            fill="#ffffff"
            stroke={INK}
            strokeWidth="2.5"
          />
          {/* Tent doorway */}
          <path d="M -7 6 L 0 -6 L 7 6 Z" fill="#ffe3e3" stroke={INK} strokeWidth="1.8" />
          {/* Red-trimmed peaked roof */}
          <path
            d="M -24 -14 L 0 -30 L 24 -14 Z"
            fill="#dc2626"
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Centered medical cross badge */}
          <circle cx="0" cy="-24" r="10.5" fill="#dc2626" stroke="#ffffff" strokeWidth="2.2" />
          <path
            d="M -2.2 -29 H 2.2 V -26.2 H 5 V -21.8 H 2.2 V -19 H -2.2 V -21.8 H -5 V -26.2 H -2.2 Z"
            fill="#ffffff"
          />
          {favorite && <FavoriteBadge x={18} y={-28} />}
        </g>
      ) : (
        <g>
          {/* Sky-blue water kiosk */}
          <rect
            x="-19"
            y="-14"
            width="38"
            height="20"
            rx="3"
            fill="#e1effe"
            stroke={INK}
            strokeWidth="2.5"
          />
          <rect x="-13" y="-10" width="26" height="8" rx="2" fill="#0c4a6e" />
          <rect
            x="-21"
            y="-2"
            width="42"
            height="4.5"
            rx="2"
            fill="#38bdf8"
            stroke={INK}
            strokeWidth="1.8"
          />
          {/* Blue roof */}
          <path
            d="M -22 -14 L -14 -27 L 14 -27 L 22 -14 Z"
            fill="#0284c7"
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Centered vector water droplet badge */}
          <circle cx="0" cy="-24" r="10.5" fill="#0284c7" stroke="#ffffff" strokeWidth="2.2" />
          <path
            d="M 0 -30 C 3.5 -25.5, 5 -22.5, 5 -20.5 A 5 5 0 0 1 -5 -20.5 C -5 -22.5, -3.5 -25.5, 0 -30 Z"
            fill="#ffffff"
          />
          {favorite && <FavoriteBadge x={18} y={-28} />}
        </g>
      )}
      <title>{label}</title>
    </g>
  );
}

/** Ultra-visible friend radar beacon + bold nameplate readable across the screen. */
export function FriendBeacon({
  friend,
  initialsText,
  color,
  stale,
  staleLabel,
  selected,
  scale,
  onSelect,
}: {
  friend: CrewMemberLocation;
  initialsText: string;
  color: string;
  stale: boolean;
  staleLabel: string;
  selected: boolean;
  scale: number;
  onSelect: () => void;
}) {
  const displayName = stale ? `${friend.display_name} (${staleLabel})` : friend.display_name;
  const pillW = Math.max(66, displayName.length * 8 + 24);

  return (
    <g
      data-marker="friend"
      className={`fmap-marker fmap-friend-beacon ${selected ? "is-selected" : ""}`}
      transform={`scale(${scale})`}
      opacity={stale ? 0.68 : 1}
      onClick={onSelect}
    >
      {/* Generous click target covering both pin head & name pill */}
      <circle cy="-30" r="40" fill="transparent" />

      {/* Expanding radar pulse rings so friends pop from a mile away */}
      {!stale && (
        <g transform="translate(0 -30)" pointerEvents="none">
          <circle r="24" fill={color} className="fmap-friend-pulse" />
          <circle r="24" fill={color} className="fmap-friend-pulse delay" />
        </g>
      )}

      {/* Ground anchor shadow */}
      <ellipse cx="0" cy="2" rx="11" ry="4" fill={INK} opacity="0.28" />

      {selected && (
        <circle cx="0" cy="-30" r="29" fill="none" stroke={INK} strokeWidth="3.5" strokeDasharray="6 4" />
      )}

      {/* High-contrast white outer halo + bold teardrop pin */}
      <path
        d="M 0 0 C -11 -13, -24 -20, -24 -32 A 24 24 0 1 1 24 -32 C 24 -20, 11 -13, 0 0 Z"
        fill="#ffffff"
        stroke={INK}
        strokeWidth="3.6"
        strokeLinejoin="round"
      />
      <circle
        cx="0"
        cy="-32"
        r="19"
        fill={color}
        stroke={INK}
        strokeWidth="2.4"
        strokeDasharray={stale ? "5 3" : undefined}
      />
      <text
        y="-31.5"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="14.5"
        fontWeight="900"
        fill="#ffffff"
        pointerEvents="none"
      >
        {initialsText}
      </text>

      {/* Bold floating name banner above the pin */}
      <g transform="translate(0 -70)" pointerEvents="none">
        <rect
          x={-pillW / 2}
          y="-12"
          width={pillW}
          height="24"
          rx="12"
          fill="#ffffff"
          stroke={INK}
          strokeWidth="2.8"
        />
        <circle cx={-pillW / 2 + 12} cy="0" r="5" fill={color} stroke={INK} strokeWidth="1.4" />
        <text
          x="6"
          y="0.5"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="11.5"
          fontWeight="900"
          fill={INK}
        >
          {displayName}
        </text>
      </g>
    </g>
  );
}

/** Own live GPS beacon with electric blue radar pulse and accuracy halo. */
export function YouBeacon({
  label,
  accuracyRadius,
  beaconScale,
}: {
  label: string;
  accuracyRadius: number | null;
  beaconScale: number;
}) {
  return (
    <g pointerEvents="none">
      {accuracyRadius !== null && (
        <circle
          r={clamp(accuracyRadius, 12, 95)}
          fill="#2563eb"
          opacity="0.12"
          stroke="#2563eb"
          strokeWidth={1.4 * beaconScale}
          strokeDasharray={`${4 * beaconScale} ${3 * beaconScale}`}
        />
      )}
      <g transform={`scale(${beaconScale})`}>
        <circle r="22" fill="#2563eb" className="fmap-friend-pulse" />
        <circle r="13" fill="#ffffff" stroke={INK} strokeWidth="3.2" />
        <circle r="8" fill="#2563eb" />
        <g transform="translate(0 -27)">
          <rect
            x="-24"
            y="-10"
            width="48"
            height="20"
            rx="10"
            fill="#2563eb"
            stroke={INK}
            strokeWidth="2.4"
          />
          <text
            y="0.5"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="10.5"
            fontWeight="900"
            fill="#ffffff"
          >
            {label}
          </text>
        </g>
      </g>
    </g>
  );
}

/** Shared crew / personal meetup totem flag building. */
export function MeetupBeacon({
  meetup,
  selected,
  scale,
  onSelect,
}: {
  meetup: CrewMeetupPin;
  selected: boolean;
  scale: number;
  onSelect: () => void;
}) {
  const pillW = Math.max(76, Math.min(180, meetup.label.length * 7.2 + 22));

  return (
    <g
      id="meetup-pin"
      data-marker="meetup"
      className={`fmap-marker ${selected ? "is-selected" : ""}`}
      transform={`scale(${scale})`}
      onClick={onSelect}
    >
      <circle cy="-24" r="36" fill="transparent" />
      <circle cy="-4" r="24" fill="#ffe066" opacity="0.34" />
      <ellipse cx="0" cy="3" rx="12" ry="4" fill={INK} opacity="0.22" />
      {selected && (
        <circle cy="-22" r="28" fill="none" stroke={INK} strokeWidth="3" strokeDasharray="6 4" />
      )}
      {/* Flagpole + waving meetup banner */}
      <line x1="0" y1="2" x2="0" y2="-40" stroke={INK} strokeWidth="3.8" strokeLinecap="round" />
      <path
        d="M 0 -40 L 24 -33 L 18 -26 L 24 -19 L 0 -19 Z"
        fill="#ff922b"
        stroke={INK}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <circle cx="0" cy="-42" r="5" fill="#ffe066" stroke={INK} strokeWidth="2.4" />
      <g transform="translate(0 -56)" pointerEvents="none">
        <rect
          x={-pillW / 2}
          y="-11"
          width={pillW}
          height="22"
          rx="11"
          fill="#ffe066"
          stroke={INK}
          strokeWidth="2.5"
        />
        <text
          y="0.5"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="10.5"
          fontWeight="900"
          fill={INK}
        >
          {meetup.label}
        </text>
      </g>
    </g>
  );
}

/** Decorative self-portrait of Claude (a starburst with a face) bobbing in the sea. */
export function ClaudeBeacon({ label, scale }: { label: string; scale: number }) {
  const rays = Array.from({ length: 8 }, (_, i) => i * 45);
  const pillW = Math.max(76, Math.min(180, label.length * 7.2 + 22));
  return (
    <g pointerEvents="none" transform={`scale(${scale})`}>
      <ellipse cy="26" rx="22" ry="5" fill={INK} opacity="0.18" />
      {rays.map((deg) => (
        <line
          key={`o-${deg}`}
          y2="-25"
          transform={`rotate(${deg})`}
          stroke={INK}
          strokeWidth="11"
          strokeLinecap="round"
        />
      ))}
      {rays.map((deg) => (
        <line
          key={`i-${deg}`}
          y2="-25"
          transform={`rotate(${deg})`}
          stroke="#d97757"
          strokeWidth="6"
          strokeLinecap="round"
        />
      ))}
      <circle r="13" fill="#d97757" stroke={INK} strokeWidth="3" />
      <circle cx="-4.5" cy="-2.5" r="2" fill={INK} />
      <circle cx="4.5" cy="-2.5" r="2" fill={INK} />
      <path
        d="M -4.5 3.5 Q 0 8 4.5 3.5"
        fill="none"
        stroke={INK}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <g transform="translate(0 -42)">
        <rect
          x={-pillW / 2}
          y="-11"
          width={pillW}
          height="22"
          rx="11"
          fill="#fffaf5"
          stroke={INK}
          strokeWidth="2.5"
        />
        <text
          y="0.5"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="10.5"
          fontWeight="900"
          fill={INK}
        >
          {label}
        </text>
      </g>
    </g>
  );
}

/** Crisp, geometrically centered SVG UI icons for map controls and action buttons. */
export function CloseIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ZoomInIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 4.5V15.5M4.5 10H15.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ZoomOutIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4.5 10H15.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function ResetViewIcon({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4.5 9.5A5.5 5.5 0 1 1 6.2 14M4.5 5.2V9.6H8.9"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function NorthArrowIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 3L15.5 15.5L10 12.7L4.5 15.5Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WaterIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 2.8C13.4 7.1 15 10.1 15 12.6A5 5 0 0 1 5 12.6C5 10.1 6.6 7.1 10 2.8Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function MedicalCrossIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M8 4H12V8H16V12H12V16H8V12H4V8H8Z" fill="currentColor" />
    </svg>
  );
}

export function FullscreenIcon({ size = 17, exit = false }: { size?: number; exit?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      {exit ? (
        <path
          d="M8 4V8H4M12 4V8H16M8 16V12H4M12 16V12H16"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M4 8V4H8M12 4H16V8M4 12V16H8M12 16H16V12"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function LocateMeIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="4.6" stroke="currentColor" strokeWidth="2.1" />
      <circle cx="10" cy="10" r="2.2" fill="currentColor" />
      <path
        d="M10 2.5V5.2M10 14.8V17.5M2.5 10H5.2M14.8 10H17.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ChevronIcon({ size = 16, open = false }: { size?: number; open?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform 140ms ease" }}
    >
      <path
        d="M5.5 7.5L10 12.5L14.5 7.5"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function GpsPinIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 2.5C6.96 2.5 4.5 4.96 4.5 8C4.5 12.1 10 17.5 10 17.5C10 17.5 15.5 12.1 15.5 8C15.5 4.96 13.04 2.5 10 2.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="8" r="2.2" fill="currentColor" />
    </svg>
  );
}

export function MeetupPinIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M6 17V3.5M6 3.5H15L12.8 6.5L15 9.5H6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CompassFitIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="6.8" stroke="currentColor" strokeWidth="2" />
      <polygon points="10,5.2 12.3,10 10,14.8 7.7,10" fill="currentColor" />
    </svg>
  );
}

export function StarIcon({ size = 14, filled = false }: { size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 2.8L12.2 7.3L17.2 8L13.6 11.5L14.4 16.5L10 14.1L5.6 16.5L6.4 11.5L2.8 8L7.8 7.3Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ShareIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 13V4M10 4L6.5 7.5M10 4L13.5 7.5M4.5 12.5V16H15.5V12.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CheckIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4.5 10.5L8.2 14.2L15.5 6"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TrashIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4.5 5.5H15.5M7.5 5.5V3.8H12.5V5.5M6.5 5.5L7.2 16H12.8L13.5 5.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WarningIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 3.2L17.6 16.4H2.4L10 3.2Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M10 7.8V11.6"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="10" cy="14" r="1" fill="currentColor" />
    </svg>
  );
}

export function PlanetIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 17.2C6 17.2 3 14.2 3 10.4C3 6.6 6 2.8 10 2.8C14 2.8 17 6.6 17 10.4C17 14.2 14 17.2 10 17.2Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M10 17V3M10 17L5.6 5.6M10 17L4.4 9.8M10 17L14.4 5.6M10 17L15.6 9.8"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CrewIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="7.4" cy="7" r="2.6" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M2.8 16.2C2.8 13.5 4.9 11.7 7.4 11.7C9.9 11.7 12 13.5 12 16.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="14.2" cy="7.6" r="2.1" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M13.4 11.9C15.6 11.9 17.4 13.5 17.4 16.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MusicIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M8 14.2V5.6L15.4 4V12.6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="6" cy="14.6" r="2.1" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="13.4" cy="13" r="2.1" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function FoodIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M6.2 3V8.2C6.2 9.4 7.1 10.3 8.3 10.3C9.5 10.3 10.4 9.4 10.4 8.2V3"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M8.3 10.3V17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M14.6 3V17M14.6 3C16.2 3.4 17 5.2 17 7.4C17 8.8 16 9.6 14.6 9.6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SparkleIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M9.6 2.8L11.4 7.6L16.2 9.4L11.4 11.2L9.6 16L7.8 11.2L3 9.4L7.8 7.6L9.6 2.8Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M15.6 13.4L16.3 15.1L18 15.8L16.3 16.5L15.6 18.2L14.9 16.5L13.2 15.8L14.9 15.1L15.6 13.4Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function FerrisIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="9.4" r="6" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M10 9.4L10 3.4M10 9.4L15.2 6.4M10 9.4L15.2 12.4M10 9.4L10 15.4M10 9.4L4.8 12.4M10 9.4L4.8 6.4"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <circle cx="10" cy="9.4" r="1.3" fill="currentColor" />
    </svg>
  );
}
