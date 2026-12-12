import type {
  ShellSkinId,
  ShellyBaseState,
  WardrobeSelection,
} from "./types";
import { ShellBottom, ShellDefs, ShellTop } from "./ShellSkins";
import {
  ShellyGlasses,
  ShellyHat,
  ShellyPants,
  ShellyShirt,
} from "./Wardrobe";
import "./shelly.css";

interface ShellyRigProps {
  skin: ShellSkinId;
  state?: ShellyBaseState;
  wardrobe?: WardrobeSelection;
  size?: number;
}

const DEFAULT_WARDROBE: WardrobeSelection = {
  hat: "none",
  glasses: "none",
  shirt: "none",
  pants: "none",
};

const OUTLINE = "#2b1d2e";

function ShellyFaceExpressions({ state }: { state: ShellyBaseState }) {
  return (
    <>
      {/* Cheeks */}
      <ellipse
        cx="112"
        cy="152"
        rx={state === "fat" ? 15 : 11}
        ry={state === "fat" ? 9 : 6.5}
        fill={
          state === "sunburnt"
            ? "#ff3b30"
            : state === "drunk"
              ? "#ff4d8d"
              : state === "dry"
                ? "#d9a08b"
                : "#ff7aa2"
        }
        opacity={
          state === "drunk" || state === "sunburnt"
            ? 0.85
            : state === "low_health"
              ? 0.25
              : 0.55
        }
      />
      <ellipse
        cx="208"
        cy="152"
        rx={state === "fat" ? 15 : 11}
        ry={state === "fat" ? 9 : 6.5}
        fill={
          state === "sunburnt"
            ? "#ff3b30"
            : state === "drunk"
              ? "#ff4d8d"
              : state === "dry"
                ? "#d9a08b"
                : "#ff7aa2"
        }
        opacity={
          state === "drunk" || state === "sunburnt"
            ? 0.85
            : state === "low_health"
              ? 0.25
              : 0.55
        }
      />

      {/* Eyes */}
      <g className="shelly-eyes">
        {state === "sleepy" && (
          <>
            <path
              d="M 120 140 Q 132 148, 144 140"
              fill="none"
              stroke={OUTLINE}
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            <path
              d="M 176 140 Q 188 148, 200 140"
              fill="none"
              stroke={OUTLINE}
              strokeWidth="4.8"
              strokeLinecap="round"
            />
          </>
        )}

        {state === "low_health" && (
          <>
            <path
              d="M 123 130 L 141 146 M 141 130 L 123 146"
              stroke={OUTLINE}
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            <path
              d="M 179 130 L 197 146 M 197 130 L 179 146"
              stroke={OUTLINE}
              strokeWidth="4.8"
              strokeLinecap="round"
            />
          </>
        )}

        {state === "drunk" && (
          <>
            <g className="shelly-spiral-eye">
              <circle cx="132" cy="138" r="12" fill="#fff8f8" stroke={OUTLINE} strokeWidth="3.5" />
              <path
                d="M 132 138 m -2 0 a 2 2 0 1 0 4 0 a 4.5 4.5 0 1 0 -9 0 a 7.5 7.5 0 1 0 15 0"
                fill="none"
                stroke={OUTLINE}
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </g>
            <g className="shelly-spiral-eye">
              <circle cx="188" cy="138" r="12" fill="#fff8f8" stroke={OUTLINE} strokeWidth="3.5" />
              <path
                d="M 188 138 m -2 0 a 2 2 0 1 0 4 0 a 4.5 4.5 0 1 0 -9 0 a 7.5 7.5 0 1 0 15 0"
                fill="none"
                stroke={OUTLINE}
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </g>
          </>
        )}

        {state === "fat" && (
          <>
            <path
              d="M 120 140 Q 132 130, 144 140"
              fill="none"
              stroke={OUTLINE}
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            <path
              d="M 176 140 Q 188 130, 200 140"
              fill="none"
              stroke={OUTLINE}
              strokeWidth="4.8"
              strokeLinecap="round"
            />
          </>
        )}

        {(state === "idle" ||
          state === "sunburnt" ||
          state === "sad" ||
          state === "dry") && (
          <>
            <g className="shelly-eye-left">
              <ellipse
                cx="132"
                cy="138"
                rx={state === "dry" ? 9.5 : 10.5}
                ry={state === "dry" ? 10.5 : 12.5}
                fill={OUTLINE}
              />
              <circle cx="128.5" cy="133.5" r="4" fill="#ffffff" />
              <circle
                cx="135.5"
                cy="142"
                r="2"
                fill="#ffffff"
                opacity="0.85"
              />
            </g>
            <g className="shelly-eye-right">
              <ellipse
                cx="188"
                cy="138"
                rx={state === "dry" ? 9.5 : 10.5}
                ry={state === "dry" ? 10.5 : 12.5}
                fill={OUTLINE}
              />
              <circle cx="184.5" cy="133.5" r="4" fill="#ffffff" />
              <circle
                cx="191.5"
                cy="142"
                r="2"
                fill="#ffffff"
                opacity="0.85"
              />
            </g>
          </>
        )}
      </g>

      {/* Eyebrows for angry / sad / dry */}
      {state === "sunburnt" && (
        <g stroke={OUTLINE} strokeWidth="4.8" strokeLinecap="round">
          <path d="M 118 119 L 144 128" />
          <path d="M 202 119 L 176 128" />
        </g>
      )}
      {state === "sad" && (
        <g stroke={OUTLINE} strokeWidth="4" strokeLinecap="round">
          <path d="M 118 126 Q 130 124, 140 118" fill="none" />
          <path d="M 202 126 Q 190 124, 180 118" fill="none" />
        </g>
      )}

      {/* Mouth */}
      {state === "idle" && (
        <path
          d="M 149 152 Q 160 164, 171 152"
          fill="none"
          stroke={OUTLINE}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      )}
      {state === "sunburnt" && (
        <path
          d="M 145 159 Q 160 147, 175 159"
          fill="none"
          stroke={OUTLINE}
          strokeWidth="4.8"
          strokeLinecap="round"
        />
      )}
      {state === "sleepy" && (
        <ellipse
          cx="160"
          cy="156"
          rx="6"
          ry="7.5"
          fill="#ff8fa3"
          stroke={OUTLINE}
          strokeWidth="3.8"
        />
      )}
      {state === "sad" && (
        <path
          d="M 147 160 Q 160 150, 173 160"
          fill="none"
          stroke={OUTLINE}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
      )}
      {state === "dry" && (
        <g>
          <path
            d="M 148 153 Q 160 160, 172 153"
            fill="none"
            stroke={OUTLINE}
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          {/* Panting tongue */}
          <path
            d="M 155 156 Q 160 173, 166 156 Z"
            fill="#ff6b81"
            stroke={OUTLINE}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
        </g>
      )}
      {state === "fat" && (
        <path
          d="M 150 154 Q 155 159, 160 154 Q 165 159, 170 154"
          fill="none"
          stroke={OUTLINE}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
      )}
      {state === "low_health" && (
        <path
          d="M 146 158 Q 153 153, 160 158 Q 167 163, 174 158"
          fill="none"
          stroke={OUTLINE}
          strokeWidth="4"
          strokeLinecap="round"
        />
      )}
      {state === "drunk" && (
        <path
          d="M 146 154 Q 153 162, 160 154 Q 167 162, 174 154"
          fill="none"
          stroke={OUTLINE}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
      )}
    </>
  );
}

function ShellyStateEffects({ state }: { state: ShellyBaseState }) {
  return (
    <g className="shelly-fx">
      {/* Sunburnt steam puffs & anger vein */}
      {state === "sunburnt" && (
        <g>
          <path
            d="M 102 90 Q 94 76, 104 62 M 218 90 Q 226 76, 216 62"
            fill="none"
            stroke="#ffffff"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.85"
            className="fx-steam"
          />
          {/* Anime anger mark */}
          <path
            d="M 214 114 Q 220 120, 226 114 M 214 128 Q 220 122, 226 128 M 213 115 Q 219 121, 213 127 M 227 115 Q 221 121, 227 127"
            fill="none"
            stroke="#ff2a2a"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Sleepy floating Zzz */}
      {state === "sleepy" && (
        <g className="fx-zzz" fill="#5c7cfa" fontWeight="900">
          <text x="218" y="102" fontSize="18">
            Z
          </text>
          <text x="234" y="82" fontSize="22">
            z
          </text>
          <text x="248" y="60" fontSize="26">
            Z
          </text>
        </g>
      )}

      {/* Sad animated tears */}
      {state === "sad" && (
        <g className="fx-tears">
          <path
            d="M 122 148 Q 116 160, 122 164 Q 128 160, 122 148 Z"
            fill="#74c0fc"
            stroke={OUTLINE}
            strokeWidth="2.5"
          />
          <path
            d="M 198 148 Q 192 160, 198 164 Q 204 160, 198 148 Z"
            fill="#74c0fc"
            stroke={OUTLINE}
            strokeWidth="2.5"
          />
        </g>
      )}

      {/* Dry crack lines */}
      {state === "dry" && (
        <g stroke="#7a5c43" strokeWidth="2.6" strokeLinecap="round" opacity="0.65">
          <path d="M 94 126 L 106 134 L 100 144" fill="none" />
          <path d="M 224 122 L 214 132 L 220 142" fill="none" />
        </g>
      )}

      {/* Low health band-aid */}
      {state === "low_health" && (
        <g transform="translate(198 104) rotate(22)">
          <rect
            x="-16"
            y="-7"
            width="32"
            height="14"
            rx="6"
            fill="#ffe8cc"
            stroke={OUTLINE}
            strokeWidth="3"
          />
          <rect x="-5" y="-6" width="10" height="12" fill="#ffd8a8" />
        </g>
      )}

      {/* Drunk floating hiccup bubbles */}
      {state === "drunk" && (
        <g className="fx-bubbles">
          <circle cx="222" cy="112" r="7" fill="#ffd6e7" stroke={OUTLINE} strokeWidth="2.5" opacity="0.9" />
          <circle cx="238" cy="92" r="5" fill="#d0bfff" stroke={OUTLINE} strokeWidth="2.5" opacity="0.85" />
          <circle cx="226" cy="74" r="4" fill="#ffe066" stroke={OUTLINE} strokeWidth="2.2" opacity="0.85" />
        </g>
      )}
    </g>
  );
}

export function ShellyRig({
  skin,
  state = "idle",
  wardrobe = DEFAULT_WARDROBE,
  size = 280,
}: ShellyRigProps) {
  return (
    <div
      className={`shelly-stage shelly-state-${state}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 320 320"
        width={size}
        height={size}
        className="shelly-svg"
        role="img"
        aria-label={`Shelly mascot (${skin} shell, ${state} state)`}
      >
        <ShellDefs />

        {/* Ground shadow */}
        <ellipse
          cx="160"
          cy="272"
          rx="68"
          ry="13"
          fill="#2b1d2e"
          opacity="0.14"
          className="shelly-shadow"
        />

        {/* Root rig */}
        <g className="shelly-root">
          {/* Legs */}
          <g className="shelly-legs">
            <g className="shelly-leg-left">
              <path
                d="M 134 214 L 130 248 Q 128 260, 114 260 Q 106 260, 108 252 Q 112 246, 124 246"
                fill="none"
                stroke={OUTLINE}
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <ellipse
                cx="118"
                cy="256"
                rx="13"
                ry="8"
                fill="#ffe5d9"
                stroke={OUTLINE}
                strokeWidth="4.5"
              />
            </g>

            <g className="shelly-leg-right">
              <path
                d="M 186 214 L 190 248 Q 192 260, 206 260 Q 214 260, 212 252 Q 208 246, 196 246"
                fill="none"
                stroke={OUTLINE}
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <ellipse
                cx="202"
                cy="256"
                rx="13"
                ry="8"
                fill="#ffe5d9"
                stroke={OUTLINE}
                strokeWidth="4.5"
              />
            </g>
          </g>

          {/* Torso / Shell */}
          <g className="shelly-body">
            {/* Left arm */}
            <g className="shelly-arm-left">
              <path
                d="M 82 174 C 54 176, 44 198, 56 212"
                fill="none"
                stroke={OUTLINE}
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              <circle
                cx="56"
                cy="212"
                r="9.5"
                fill="#ffe5d9"
                stroke={OUTLINE}
                strokeWidth="4.5"
              />
            </g>

            {/* Right arm */}
            <g className="shelly-arm-right">
              <path
                d="M 238 174 C 266 176, 276 198, 264 212"
                fill="none"
                stroke={OUTLINE}
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              <circle
                cx="264"
                cy="212"
                r="9.5"
                fill="#ffe5d9"
                stroke={OUTLINE}
                strokeWidth="4.5"
              />
            </g>

            {/* Bottom shell */}
            <ShellBottom skin={skin} />

            {/* Pants */}
            <ShellyPants pants={wardrobe.pants} />

            {/* Shirt */}
            <ShellyShirt shirt={wardrobe.shirt} />

            {/* Top shell */}
            <g className="shelly-shell-top">
              <ShellTop skin={skin} />

              {/* Face mounted on shell front */}
              <g className="shelly-face">
                <ShellyFaceExpressions state={state} />
                <ShellyGlasses glasses={wardrobe.glasses} />
              </g>

              {/* Hat */}
              <ShellyHat hat={wardrobe.hat} skin={skin} />
            </g>

            {/* State-specific FX */}
            <ShellyStateEffects state={state} />
          </g>
        </g>
      </svg>
    </div>
  );
}
