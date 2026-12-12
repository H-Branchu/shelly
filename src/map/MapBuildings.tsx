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
  const isMajorStage = place.category === "stage" && place.legendNumber <= 3;
  const isFerris = place.category === "fun" && place.name.toLowerCase().includes("ferris");

  return (
    <g
      data-marker="edition"
      className={`fmap-marker ${selected ? "is-selected" : ""}`}
      transform={`scale(${scale})`}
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
          <RoofNumberBadge num={place.legendNumber} y={-24} fill="#ffffff" />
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
          <RoofNumberBadge num={place.legendNumber} y={-19} fill="#ffffff" />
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
          <RoofNumberBadge num={place.legendNumber} y={-22} fill="#ffffff" />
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
