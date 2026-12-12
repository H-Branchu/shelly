import type {
  ShellSkinId,
  ShellyActionAnimation,
  ShellyBaseState,
  ShellyDeathAnimation,
  TimeOfDay,
  WardrobeSelection,
} from "./types";
import { ShellBottom, ShellDefs, ShellTop } from "./ShellSkins";
import {
  ShellyGlasses,
  ShellyHat,
  ShellyPants,
  ShellyShirt,
} from "./Wardrobe";
import { useShellyRigMotion } from "./useShellyRigMotion";
import "./shelly.css";

interface ShellyRigProps {
  skin: ShellSkinId;
  state?: ShellyBaseState;
  action?: ShellyActionAnimation | null;
  death?: ShellyDeathAnimation | null;
  pearlOpening?: boolean;
  timeOfDay?: TimeOfDay;
  wardrobe?: WardrobeSelection;
  size?: number;
}

const DEFAULT_WARDROBE: WardrobeSelection = {
  hat: "none",
  glasses: "none",
  shirt: "none",
  pants: "none",
};

const OUTLINE = "#120e1a";

function ShellyFaceExpressions({
  state,
  action,
}: {
  state: ShellyBaseState;
  action: ShellyActionAnimation | null;
}) {
  return (
    <>
      {/* Cheeks — only for physical flush (sunburnt / drunk), never cute blush */}
      {(state === "sunburnt" || state === "drunk") && (
        <>
          <ellipse
            cx="112"
            cy="152"
            rx="11"
            ry="5"
            fill={state === "sunburnt" ? "#e03131" : "#d6336c"}
            opacity="0.65"
          />
          <ellipse
            cx="208"
            cy="152"
            rx="11"
            ry="5"
            fill={state === "sunburnt" ? "#e03131" : "#d6336c"}
            opacity="0.65"
          />
        </>
      )}

      {/* Eyes */}
      <g className="shelly-eyes">
        {state === "sleepy" && (
          <>
            {/* Heavy droopy dead-tired eyes with dark under-eye bags */}
            <path d="M 116 138 L 146 141" stroke={OUTLINE} strokeWidth="4.8" strokeLinecap="round" />
            <path d="M 174 141 L 204 138" stroke={OUTLINE} strokeWidth="4.8" strokeLinecap="round" />
            <path d="M 120 147 Q 132 151, 144 147" fill="none" stroke={OUTLINE} strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
            <path d="M 176 147 Q 188 151, 200 147" fill="none" stroke={OUTLINE} strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
          </>
        )}

        {state === "low_health" && (
          <>
            {/* Sharp X-ed out KO eyes */}
            <path d="M 121 130 L 143 146 M 143 130 L 121 146" stroke={OUTLINE} strokeWidth="5" strokeLinecap="round" />
            <path d="M 177 130 L 199 146 M 199 130 L 177 146" stroke={OUTLINE} strokeWidth="5" strokeLinecap="round" />
          </>
        )}

        {state === "drunk" && (
          <>
            {/* Uneven, glazed-over half-lidded tipsy eyes */}
            <g className="shelly-eye-left">
              <path
                d="M 116 132 L 147 138 L 144 147 Q 130 149, 118 145 Z"
                fill="#fff5f5"
                stroke={OUTLINE}
                strokeWidth="3.6"
                strokeLinejoin="round"
              />
              <circle cx="129" cy="141" r="4.8" fill={OUTLINE} />
            </g>
            <g className="shelly-eye-right">
              <path
                d="M 173 134 L 204 129 L 202 146 Q 188 148, 175 144 Z"
                fill="#fff5f5"
                stroke={OUTLINE}
                strokeWidth="3.6"
                strokeLinejoin="round"
              />
              <circle cx="192" cy="138" r="4.8" fill={OUTLINE} />
            </g>
          </>
        )}

        {state === "fat" && (
          <>
            {/* Food-coma half-open heavy eyes */}
            <g className="shelly-eye-left">
              <path
                d="M 116 135 L 146 137 L 144 145 Q 130 147, 118 144 Z"
                fill="#ffffff"
                stroke={OUTLINE}
                strokeWidth="3.6"
                strokeLinejoin="round"
              />
              <circle cx="132" cy="141" r="4.2" fill={OUTLINE} />
            </g>
            <g className="shelly-eye-right">
              <path
                d="M 204 135 L 174 137 L 176 145 Q 190 147, 202 144 Z"
                fill="#ffffff"
                stroke={OUTLINE}
                strokeWidth="3.6"
                strokeLinejoin="round"
              />
              <circle cx="188" cy="141" r="4.2" fill={OUTLINE} />
            </g>
          </>
        )}

        {state === "sunburnt" && (
          <>
            {/* Pissed-off squinting glare */}
            <g className="shelly-eye-left">
              <path
                d="M 116 128 L 147 137 L 144 146 L 118 143 Z"
                fill="#ffffff"
                stroke={OUTLINE}
                strokeWidth="3.6"
                strokeLinejoin="round"
              />
              <circle cx="134" cy="139" r="4.8" fill={OUTLINE} />
            </g>
            <g className="shelly-eye-right">
              <path
                d="M 204 128 L 173 137 L 176 146 L 202 143 Z"
                fill="#ffffff"
                stroke={OUTLINE}
                strokeWidth="3.6"
                strokeLinejoin="round"
              />
              <circle cx="186" cy="139" r="4.8" fill={OUTLINE} />
            </g>
          </>
        )}

        {(state === "sad" || state === "dry") && (
          <>
            {/* Downcast, drained eyes — not sparkly anime eyes */}
            <g className="shelly-eye-left">
              <path
                d="M 117 136 L 146 131 L 144 146 Q 130 148, 118 145 Z"
                fill={state === "dry" ? "#f1e8dc" : "#ffffff"}
                stroke={OUTLINE}
                strokeWidth="3.6"
                strokeLinejoin="round"
              />
              <circle cx="132" cy="141" r="4.6" fill={OUTLINE} />
            </g>
            <g className="shelly-eye-right">
              <path
                d="M 203 136 L 174 131 L 176 146 Q 190 148, 202 145 Z"
                fill={state === "dry" ? "#f1e8dc" : "#ffffff"}
                stroke={OUTLINE}
                strokeWidth="3.6"
                strokeLinejoin="round"
              />
              <circle cx="188" cy="141" r="4.6" fill={OUTLINE} />
            </g>
          </>
        )}

        {(state === "idle" || state === "hyper") && (
          <>
            {/* Sharp, confident half-lidded eyes */}
            <g className="shelly-eye-left">
              <path
                d="M 116 130 L 147 134 L 144 146 Q 130 148, 118 144 Z"
                fill="#ffffff"
                stroke={OUTLINE}
                strokeWidth="3.6"
                strokeLinejoin="round"
              />
              <circle cx="134" cy="139" r="5.5" fill={OUTLINE} />
              <circle cx="136" cy="136.5" r="2" fill="#ffffff" />
            </g>
            <g className="shelly-eye-right">
              <path
                d="M 204 130 L 173 134 L 176 146 Q 190 148, 202 144 Z"
                fill="#ffffff"
                stroke={OUTLINE}
                strokeWidth="3.6"
                strokeLinejoin="round"
              />
              <circle cx="186" cy="139" r="5.5" fill={OUTLINE} />
              <circle cx="188" cy="136.5" r="2" fill="#ffffff" />
            </g>
          </>
        )}
      </g>

      {/* Eyebrows for attitude / angry / sad */}
      {(state === "idle" || state === "hyper") && (
        <g stroke={OUTLINE} strokeWidth="4.6" strokeLinecap="round">
          {/* Confident slightly angled festival brows */}
          <path d="M 118 122 Q 132 119, 144 125" fill="none" />
          <path d="M 176 124 Q 188 117, 202 121" fill="none" />
        </g>
      )}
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
      {action === "eat_food" || action === "burp" ? (
        <ellipse
          cx="160"
          cy="157"
          rx={action === "burp" ? 11.5 : 9.5}
          ry={action === "burp" ? 12.5 : 10.5}
          fill="#ff758f"
          stroke={OUTLINE}
          strokeWidth="4"
          className="shelly-mouth-open"
        />
      ) : action === "drink_water" || action === "drink_potion" || action === "energy_boost" ? (
        <circle
          cx="160"
          cy="157"
          r="5.5"
          fill="#ff758f"
          stroke={OUTLINE}
          strokeWidth="3.8"
          className="shelly-mouth-sip"
        />
      ) : action === "become_sleepy" ? (
        <ellipse
          cx="160"
          cy="157"
          rx="10"
          ry="12.5"
          fill="#ff8fa3"
          stroke={OUTLINE}
          strokeWidth="4"
          className="shelly-mouth-yawn"
        />
      ) : (
        <>
          {state === "idle" && (
            <path
              d="M 148 156 Q 162 161, 174 151"
              fill="none"
              stroke={OUTLINE}
              strokeWidth="4.4"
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
            <path
              d="M 150 158 L 170 158"
              fill="none"
              stroke={OUTLINE}
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          )}
          {state === "sad" && (
            <path
              d="M 146 160 Q 160 151, 174 160"
              fill="none"
              stroke={OUTLINE}
              strokeWidth="4.4"
              strokeLinecap="round"
            />
          )}
          {state === "dry" && (
            <path
              d="M 146 156 L 154 159 L 160 155 L 166 159 L 174 156"
              fill="none"
              stroke={OUTLINE}
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {state === "fat" && (
            <g>
              {/* Clean stuffed mouth with 2 corner semicircles touching the mouth ends */}
              <path
                d="M 146 157 Q 160 154, 174 157"
                fill="none"
                stroke={OUTLINE}
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <path
                d="M 139 150 A 7 7 0 0 1 139 164"
                fill="none"
                stroke={OUTLINE}
                strokeWidth="3.8"
                strokeLinecap="round"
              />
              <path
                d="M 181 150 A 7 7 0 0 0 181 164"
                fill="none"
                stroke={OUTLINE}
                strokeWidth="3.8"
                strokeLinecap="round"
              />
            </g>
          )}
          {state === "low_health" && (
            <path
              d="M 146 158 Q 153 153, 160 158 Q 167 163, 174 158"
              fill="none"
              stroke={OUTLINE}
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          )}
          {state === "drunk" && (
            <path
              d="M 146 156 Q 154 162, 162 155 Q 168 152, 174 157"
              fill="none"
              stroke={OUTLINE}
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          )}
          {state === "hyper" && (
            <path
              d="M 144 152 Q 160 166, 176 150 Z"
              fill="#ffffff"
              stroke={OUTLINE}
              strokeWidth="3.8"
              strokeLinejoin="round"
            />
          )}
        </>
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

      {/* Hyper energy sparks */}
      {state === "hyper" && (
        <g className="fx-hyper-sparks">
          <path
            d="M 96 98 L 106 84 L 102 96 L 112 96 L 100 112 L 104 100 Z"
            fill="#ffe066"
            stroke={OUTLINE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M 218 92 L 228 78 L 224 90 L 234 90 L 222 106 L 226 94 Z"
            fill="#3bc9db"
            stroke={OUTLINE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </g>
      )}
    </g>
  );
}

function ShellyHeldProp({ action }: { action: ShellyActionAnimation | null }) {
  if (!action) return null;

  // Mounted directly at Shelly's right hand center (264, 214)
  // so it moves and rotates 100% in sync with the 2-segment arm.
  return (
    <g className="shelly-held-prop" transform="translate(264 214)">
      {action === "drink_water" && (
        <g className="prop-water-cup">
          {/* Glass positioned so the right hand grips the side and the bent straw tip
              lands dead-center on Shelly's sipping mouth (160, 157) */}
          <g transform="translate(-4 -2)">
            {/* Bent striped straw — tip at (-13, -33) maps to (160, 157) in body coords */}
            <path
              d="M 2 -16 L 2 -33 L -13 -33"
              fill="none"
              stroke="#ff6b8b"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 2 -16 L 2 -33 L -13 -33"
              fill="none"
              stroke="#ffffff"
              strokeWidth="4.5"
              strokeDasharray="4 5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="prop-straw-flow"
            />
            {/* Glass body */}
            <path
              d="M -15 -18 L 15 -18 L 11 18 Q 0 22, -11 18 Z"
              fill="#d0ebff"
              stroke={OUTLINE}
              strokeWidth="3.6"
              strokeLinejoin="round"
            />
            {/* Water fill inside (drains smoothly as Shelly sucks) */}
            <g className="prop-liquid-drain">
              <path
                d="M -13 -6 Q 0 -2, 13 -6 L 10 16 Q 0 20, -10 16 Z"
                fill="#4dabf7"
                opacity="0.9"
              />
              <ellipse cx="0" cy="-6" rx="12" ry="3.2" fill="#a5d8ff" />
            </g>
            {/* Rising sip bubbles inside the glass */}
            <g className="prop-sip-bubbles" fill="#ffffff" opacity="0.85">
              <circle cx="-4" cy="8" r="2.2" />
              <circle cx="3" cy="2" r="1.8" />
              <circle cx="0" cy="-4" r="1.5" />
            </g>
            {/* Ice cubes */}
            <rect
              x="-8"
              y="-4"
              width="8"
              height="8"
              rx="2"
              transform="rotate(-12 -4 0)"
              fill="#e7f5ff"
              stroke="#74c0fc"
              strokeWidth="1.6"
            />
            <rect
              x="2"
              y="-1"
              width="7"
              height="7"
              rx="2"
              transform="rotate(14 5 2)"
              fill="#e7f5ff"
              stroke="#74c0fc"
              strokeWidth="1.6"
            />
            {/* Glass rim & specular highlight */}
            <ellipse
              cx="0"
              cy="-18"
              rx="15"
              ry="3.8"
              fill="#e7f5ff"
              stroke={OUTLINE}
              strokeWidth="3"
            />
            <path
              d="M -9 -10 L -7 12"
              stroke="#ffffff"
              strokeWidth="2.8"
              strokeLinecap="round"
              opacity="0.8"
            />
          </g>
        </g>
      )}

      {action === "eat_food" && (
        <g className="prop-burger">
          {/* Bottom bun */}
          <path
            d="M -20 4 L 20 4 Q 20 13, 0 13 Q -20 13, -20 4 Z"
            fill="#f4a261"
            stroke={OUTLINE}
            strokeWidth="3.4"
          />
          {/* Juicy patty */}
          <rect
            x="-21"
            y="-4"
            width="42"
            height="9"
            rx="4.5"
            fill="#7f4f24"
            stroke={OUTLINE}
            strokeWidth="3"
          />
          {/* Melted cheese triangle */}
          <path
            d="M -18 -4 L 18 -4 L 10 4 L 0 -1 L -10 5 Z"
            fill="#ffd43b"
            stroke={OUTLINE}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Tomato slice */}
          <rect
            x="-18"
            y="-9"
            width="36"
            height="5.5"
            rx="2.5"
            fill="#ff595e"
            stroke={OUTLINE}
            strokeWidth="2.4"
          />
          {/* Crisp wavy lettuce */}
          <path
            d="M -22 -9 Q -14 -4, -6 -9 Q 2 -4, 10 -9 Q 16 -4, 22 -9"
            fill="none"
            stroke="#51cf66"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Golden sesame top bun */}
          <path
            d="M -21 -10 C -21 -29, 21 -29, 21 -10 Z"
            fill="#f4a261"
            stroke={OUTLINE}
            strokeWidth="3.6"
            strokeLinejoin="round"
          />
          {/* Bun highlight */}
          <path
            d="M -13 -21 Q -4 -25, 6 -23"
            fill="none"
            stroke="#ffe8cc"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.85"
          />
          {/* Sesame seeds */}
          <ellipse cx="-8" cy="-17" rx="2" ry="1.2" transform="rotate(-15 -8 -17)" fill="#fff3bf" />
          <ellipse cx="3" cy="-19" rx="2" ry="1.2" transform="rotate(10 3 -19)" fill="#fff3bf" />
          <ellipse cx="11" cy="-15" rx="2" ry="1.2" transform="rotate(20 11 -15)" fill="#fff3bf" />
        </g>
      )}

      {action === "drink_potion" && (
        <g className="prop-potion">
          {/* Open flared bottle lip & neck (no cork — ready to drink!) */}
          <rect
            x="-8"
            y="-38"
            width="16"
            height="5"
            rx="2.5"
            fill="#f3f0ff"
            stroke={OUTLINE}
            strokeWidth="2.8"
          />
          <rect
            x="-6"
            y="-33"
            width="12"
            height="11"
            fill="#f3f0ff"
            stroke={OUTLINE}
            strokeWidth="3"
          />
          {/* Gold neck collar */}
          <rect
            x="-7"
            y="-25"
            width="14"
            height="4"
            rx="2"
            fill="#ffd43b"
            stroke={OUTLINE}
            strokeWidth="2"
          />
          {/* Round alchemist glass bulb */}
          <circle
            cx="0"
            cy="-8"
            r="18"
            fill="#e5dbff"
            stroke={OUTLINE}
            strokeWidth="3.8"
          />
          {/* Glowing magic liquid (drains as Shelly drinks) */}
          <g className="prop-liquid-drain">
            <path
              d="M -15 -8 Q -6 -13, 0 -8 Q 6 -3, 15 -8 A 15 15 0 1 1 -15 -8 Z"
              fill="#9775fa"
            />
            <path
              d="M -14 -5 Q 0 -11, 14 -5 A 14.5 14.5 0 0 1 -14 -5 Z"
              fill="#3bc9db"
              opacity="0.75"
            />
          </g>
          {/* Floating fizz bubbles inside flask */}
          <circle cx="-5" cy="-2" r="2.6" fill="#ffffff" opacity="0.85" />
          <circle cx="5" cy="1" r="2" fill="#ffe066" opacity="0.9" />
          <circle cx="1" cy="-6" r="1.6" fill="#ffffff" opacity="0.85" />
          {/* Curved glass shine */}
          <path
            d="M -11 -15 A 13 13 0 0 1 -3 -20"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.9"
          />
        </g>
      )}
    </g>
  );
}

function ShellyActionProps({ action }: { action: ShellyActionAnimation | null }) {
  if (!action) return null;

  return (
    <g className={`shelly-action-overlay shelly-action-fx-${action}`}>
      {/* Get burnt by sun: overhead heat shimmer, sizzle sparks & sweat drops */}
      {action === "get_burnt" && (
        <g>
          {/* Rising heatwave squiggles */}
          <g
            className="fx-heatwaves"
            fill="none"
            stroke="#ff6b6b"
            strokeWidth="3.8"
            strokeLinecap="round"
            opacity="0.85"
          >
            <path d="M 100 108 Q 92 94, 100 80 Q 108 66, 100 52" />
            <path d="M 160 88 Q 152 74, 160 60 Q 168 46, 160 32" />
            <path d="M 220 108 Q 212 94, 220 80 Q 228 66, 220 52" />
          </g>

          {/* Sizzle sparks & sweat drop */}
          <g className="fx-sizzle">
            <path
              d="M 86 132 Q 78 144, 86 148 Q 94 144, 86 132 Z"
              fill="#74c0fc"
              stroke={OUTLINE}
              strokeWidth="2.4"
            />
            <path
              d="M 232 126 L 238 118 M 238 134 L 246 132 M 230 142 L 238 146"
              stroke="#ff922b"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </g>
        </g>
      )}

      {/* Drink magic potion: 4-point arcane sparkles */}
      {action === "drink_potion" && (
        <g className="fx-potion-sparkles">
          <path
            d="M 118 88 L 121 96 L 129 99 L 121 102 L 118 110 L 115 102 L 107 99 L 115 96 Z"
            fill="#da77f2"
            stroke={OUTLINE}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M 202 82 L 205 89 L 212 92 L 205 95 L 202 102 L 199 95 L 192 92 L 199 89 Z"
            fill="#3bc9db"
            stroke={OUTLINE}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M 160 56 L 162 62 L 168 64 L 162 66 L 160 72 L 158 66 L 152 64 L 158 62 Z"
            fill="#ffe066"
            stroke={OUTLINE}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="102" cy="130" r="3.5" fill="#3bc9db" />
          <circle cx="218" cy="126" r="3.5" fill="#da77f2" />
        </g>
      )}

      {/* Funny Burp reaction */}
      {action === "burp" && (
        <g className="fx-burp-bubble">
          <path
            d="M 176 144 C 194 126, 224 124, 236 140 C 246 154, 232 174, 210 172 C 198 171, 184 162, 176 144 Z"
            fill="#d8f5a2"
            stroke={OUTLINE}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <circle cx="171" cy="153" r="4.5" fill="#d8f5a2" stroke={OUTLINE} strokeWidth="2.5" />
          <text
            x="208"
            y="153"
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="900"
            fill={OUTLINE}
          >
            BURP!
          </text>
        </g>
      )}

      {/* Energy boost burst */}
      {action === "energy_boost" && (
        <g className="fx-hyper-sparks">
          <path
            d="M 160 44 L 168 62 L 160 62 L 166 80 L 150 58 L 158 58 Z"
            fill="#ffe066"
            stroke={OUTLINE}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </g>
      )}
    </g>
  );
}

function ShellyDeathOverlay({ death }: { death: ShellyDeathAnimation | null }) {
  if (!death) return null;

  return (
    <g className={`shelly-death-fx shelly-death-fx-${death}`}>
      {/* 1. UFO Abduction — multi-stage: fly-in, beam + sparkles, mini-Shelly in dome, warp-out, 1-star review sign */}
      {death === "ufo" && (
        <g>
          <defs>
            <linearGradient id="ufo-beam-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#8ce99a" stopOpacity="0.82" />
              <stop offset="55%" stopColor="#69db7c" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#69db7c" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Tractor beam starting high above */}
          <polygon
            points="128,-4 192,-4 248,274 72,274"
            fill="url(#ufo-beam-grad)"
            className="fx-ufo-beam"
          />

          {/* Rising abduction sparkles inside beam */}
          <g className="fx-ufo-sparkles" fill="#fff9db">
            <circle cx="136" cy="210" r="3.5" />
            <circle cx="182" cy="184" r="3" />
            <circle cx="154" cy="132" r="4" />
            <circle cx="174" cy="232" r="2.8" />
            <circle cx="144" cy="76" r="2.8" />
          </g>

          {/* Detailed UFO positioned high above Shelly */}
          <g className="fx-ufo-ship" transform="translate(0 -52)">
            {/* Mini Shelly inside dome after abduction */}
            <g className="fx-ufo-mini-shelly">
              <circle cx="160" cy="30" r="10" fill="#ffb399" stroke={OUTLINE} strokeWidth="2.4" />
              <circle cx="156.5" cy="29" r="2" fill={OUTLINE} />
              <circle cx="163.5" cy="29" r="2" fill={OUTLINE} />
              <circle cx="160" cy="34" r="2" fill="#ff758f" />
            </g>
            {/* Glass dome */}
            <path
              d="M 130 42 C 130 10, 190 10, 190 42 Z"
              fill="#a5d8ff"
              fillOpacity="0.58"
              stroke={OUTLINE}
              strokeWidth="4"
            />
            <path
              d="M 140 24 Q 148 16, 160 16"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3.5"
              strokeLinecap="round"
              opacity="0.85"
            />
            {/* Metallic saucer body */}
            <ellipse
              cx="160"
              cy="44"
              rx="58"
              ry="15"
              fill="#adb5bd"
              stroke={OUTLINE}
              strokeWidth="4.2"
            />
            <ellipse cx="160" cy="40" rx="44" ry="8" fill="#ced4da" />
            {/* Blinking chasing saucer lights */}
            <circle cx="118" cy="45" r="4.2" fill="#ffe066" className="fx-ufo-light l1" />
            <circle cx="139" cy="49" r="4.2" fill="#ff6b6b" className="fx-ufo-light l2" />
            <circle cx="160" cy="51" r="4.2" fill="#69db7c" className="fx-ufo-light l3" />
            <circle cx="181" cy="49" r="4.2" fill="#ff6b6b" className="fx-ufo-light l2" />
            <circle cx="202" cy="45" r="4.2" fill="#ffe066" className="fx-ufo-light l1" />
          </g>

          {/* 1-star review sign that drops into the sand after UFO warps away */}
          <g className="fx-ufo-sign">
            <rect x="157" y="236" width="6" height="36" fill="#8d5524" stroke={OUTLINE} strokeWidth="2.5" />
            <rect
              x="66"
              y="178"
              width="188"
              height="62"
              rx="10"
              fill="#ffffff"
              stroke={OUTLINE}
              strokeWidth="3.8"
            />
            {/* 1 filled star + 4 empty stars */}
            <text x="160" y="206" textAnchor="middle" fontSize="18" fill="#f5b700">
              ★☆☆☆☆
            </text>
            <text
              x="160"
              y="227"
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="800"
              fill={OUTLINE}
            >
              Too sandy. Would not abduct again.
            </text>
          </g>
        </g>
      )}

      {/* 2. Glitch / BSOD — scanlines, RGB pixel artifacts, detailed BSOD card */}
      {death === "glitch" && (
        <g>
          {/* Corrupted RGB glitch bars */}
          <g className="fx-glitch-bars">
            <rect x="34" y="88" width="96" height="10" fill="#ff2a6d" opacity="0.85" />
            <rect x="172" y="114" width="112" height="8" fill="#05d9e8" opacity="0.85" />
            <rect x="52" y="164" width="128" height="12" fill="#ffd43b" opacity="0.85" />
            <rect x="184" y="196" width="84" height="9" fill="#ff2a6d" opacity="0.8" />
            <rect x="78" y="226" width="110" height="7" fill="#05d9e8" opacity="0.8" />
          </g>

          {/* Detailed BSOD window */}
          <g className="fx-bsod-card">
            <rect
              x="44"
              y="76"
              width="232"
              height="156"
              rx="14"
              fill="#1864ab"
              stroke={OUTLINE}
              strokeWidth="4.5"
            />
            {/* Top window bar */}
            <path
              d="M 46 94 Q 46 78, 60 78 L 260 78 Q 274 78, 274 94 L 274 98 L 46 98 Z"
              fill="#1971c2"
            />
            <circle cx="62" cy="88" r="3.5" fill="#ff6b6b" />
            <circle cx="74" cy="88" r="3.5" fill="#ffd43b" />
            <circle cx="86" cy="88" r="3.5" fill="#69db7c" />

            <g fill="#ffffff" fontFamily="monospace">
              <text x="60" y="128" fontSize="28" fontWeight="900">
                :(
              </text>
              <text x="60" y="150" fontSize="11.5" fontWeight="800">
                shelly.exe ran into a vibe error
              </text>
              <text x="60" y="167" fontSize="9.5" opacity="0.9">
                Stop code: CRITICAL_SHELL_DIED
              </text>
              <text x="60" y="182" fontSize="9.5" opacity="0.8">
                Collecting sand dump... 100%
              </text>

              {/* Mini fake QR code */}
              <g transform="translate(60 192)">
                <rect width="26" height="26" rx="2" fill="#ffffff" />
                <rect x="3" y="3" width="7" height="7" fill="#1864ab" />
                <rect x="16" y="3" width="7" height="7" fill="#1864ab" />
                <rect x="3" y="16" width="7" height="7" fill="#1864ab" />
                <rect x="13" y="13" width="4" height="4" fill="#1864ab" />
                <rect x="19" y="18" width="4" height="5" fill="#1864ab" />
              </g>
              <text x="96" y="204" fontSize="9" opacity="0.85">
                Press Revive to reboot
              </text>
              <text x="96" y="216" fontSize="8.5" opacity="0.7">
                ERR_NO_PEARL_FOUND
              </text>
            </g>
          </g>
        </g>
      )}

      {/* 3. Melted into a Puddle — Shelly melts down with cute blinking eyes floating in the puddle */}
      {death === "ascend" && (
        <g>
          {/* Expanding shiny puddle */}
          <g className="fx-melt-puddle">
            <ellipse
              cx="160"
              cy="266"
              rx="86"
              ry="16"
              fill="#ffb399"
              stroke={OUTLINE}
              strokeWidth="4"
            />
            <ellipse cx="142" cy="262" rx="28" ry="5" fill="#ffe0d4" opacity="0.7" />
          </g>

          {/* Cute floating eyes still blinking in the puddle */}
          <g className="fx-melt-eyes">
            <ellipse cx="140" cy="260" rx="8.5" ry="9.5" fill={OUTLINE} />
            <circle cx="137" cy="256" r="3" fill="#ffffff" />
            <ellipse cx="180" cy="260" rx="8.5" ry="9.5" fill={OUTLINE} />
            <circle cx="177" cy="256" r="3" fill="#ffffff" />
          </g>

          <text
            x="160"
            y="298"
            textAnchor="middle"
            fontSize="13.5"
            fontWeight="900"
            fill="#c92a2a"
            className="fx-death-caption"
          >
            literally melted · too hot fr 🫠
          </text>
        </g>
      )}

      {/* 4. Thanos Snap — chunky Infinity Gauntlet snap + golden flash + drifting ash */}
      {death === "crumble" && (
        <g>
          {/* Chunky kawaii Infinity Gauntlet snapping in top-right */}
          <g className="fx-gauntlet" transform="translate(242 74)">
            {/* Wrist cuff */}
            <rect
              x="-16"
              y="14"
              width="32"
              height="16"
              rx="4"
              fill="#e6a817"
              stroke={OUTLINE}
              strokeWidth="3.2"
            />
            {/* Fist / hand */}
            <rect
              x="-18"
              y="-14"
              width="36"
              height="30"
              rx="10"
              fill="#ffd43b"
              stroke={OUTLINE}
              strokeWidth="3.5"
            />
            {/* Snapping thumb & index finger */}
            <path
              d="M -18 0 C -28 -6, -26 -18, -14 -14"
              fill="#ffd43b"
              stroke={OUTLINE}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* 6 Infinity Stones */}
            <circle cx="-11" cy="-5" r="3" fill="#be4bdb" />
            <circle cx="-4" cy="-7" r="3" fill="#339af0" />
            <circle cx="3" cy="-7" r="3" fill="#fa5252" />
            <circle cx="10" cy="-5" r="3" fill="#fd7e14" />
            <circle cx="-13" cy="4" r="2.8" fill="#51cf66" />
            <circle cx="0" cy="4" r="4" fill="#fff3bf" stroke={OUTLINE} strokeWidth="1.5" />
          </g>

          {/* Golden snap burst lines */}
          <g className="fx-snap-flash">
            <path
              d="M 218 46 L 222 56 L 232 60 L 222 64 L 218 74 L 214 64 L 204 60 L 214 56 Z"
              fill="#ffd43b"
              stroke={OUTLINE}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <circle cx="218" cy="60" r="24" fill="none" stroke="#ffe066" strokeWidth="3.8" opacity="0.85" />
          </g>

          {/* Dense drifting Thanos-snap ash triangles, squares & dust specks blowing up-right */}
          <g opacity="0.9">
            <polygon points="118,128 128,132 122,140" fill="#5c5470" className="fx-ash a1" />
            <polygon points="138,112 148,116 142,124" fill="#495057" className="fx-ash a2" />
            <polygon points="158,118 168,122 162,130" fill="#5c5470" className="fx-ash a1" />
            <polygon points="178,136 190,140 182,148" fill="#868e96" className="fx-ash a2" />
            <polygon points="146,154 156,150 154,162" fill="#495057" className="fx-ash a3" />
            <polygon points="194,162 206,166 198,174" fill="#5c5470" className="fx-ash a1" />
            <polygon points="166,184 178,180 174,192" fill="#868e96" className="fx-ash a4" />
            <polygon points="134,174 144,178 138,186" fill="#495057" className="fx-ash a2" />
            <polygon points="184,202 194,198 190,210" fill="#5c5470" className="fx-ash a5" />
            <polygon points="114,194 124,190 120,202" fill="#868e96" className="fx-ash a3" />
            <polygon points="152,214 162,210 158,222" fill="#495057" className="fx-ash a4" />
            <polygon points="208,148 218,152 212,160" fill="#5c5470" className="fx-ash a5" />

            <rect x="124" y="148" width="6" height="6" rx="1.5" fill="#adb5bd" className="fx-ash a3" />
            <rect x="150" y="132" width="7" height="7" rx="1.5" fill="#868e96" className="fx-ash a4" />
            <rect x="196" y="144" width="6" height="6" rx="1.5" fill="#adb5bd" className="fx-ash a3" />
            <rect x="162" y="168" width="8" height="8" rx="2" fill="#495057" className="fx-ash a5" />
            <rect x="128" y="206" width="6" height="6" rx="1.5" fill="#868e96" className="fx-ash a1" />
            <rect x="176" y="152" width="5.5" height="5.5" rx="1" fill="#5c5470" className="fx-ash a2" />
            <rect x="140" y="188" width="7" height="7" rx="1.5" fill="#adb5bd" className="fx-ash a4" />
            <rect x="192" y="186" width="6" height="6" rx="1.5" fill="#495057" className="fx-ash a2" />

            <circle cx="174" cy="116" r="3.5" fill="#adb5bd" className="fx-ash a2" />
            <circle cx="204" cy="182" r="4" fill="#868e96" className="fx-ash a1" />
            <circle cx="142" cy="196" r="3.5" fill="#5c5470" className="fx-ash a3" />
            <circle cx="188" cy="126" r="3" fill="#ffd43b" className="fx-ash a4" />
            <circle cx="110" cy="162" r="3" fill="#adb5bd" className="fx-ash a5" />
            <circle cx="164" cy="142" r="3.5" fill="#ffd43b" className="fx-ash a1" />
            <circle cx="122" cy="176" r="2.8" fill="#868e96" className="fx-ash a4" />
            <circle cx="212" cy="168" r="3" fill="#adb5bd" className="fx-ash a3" />
            <circle cx="154" cy="198" r="3.2" fill="#495057" className="fx-ash a5" />
            <circle cx="180" cy="216" r="2.8" fill="#868e96" className="fx-ash a2" />
          </g>

          <text
            x="160"
            y="296"
            textAnchor="middle"
            fontSize="13.5"
            fontWeight="900"
            fill="#495057"
            className="fx-death-caption"
          >
            i don&apos;t feel so good... 🫰
          </text>
        </g>
      )}
    </g>
  );
}

const SHADOW_BY_TOD: Record<
  TimeOfDay,
  { dx: number; sx: number; sy: number; coreOpacity: number }
> = {
  morning: { dx: 18, sx: 1.18, sy: 0.95, coreOpacity: 0.45 },
  day: { dx: 0, sx: 1.0, sy: 1.0, coreOpacity: 0.55 },
  sunset: { dx: -22, sx: 1.28, sy: 0.92, coreOpacity: 0.55 },
  night: { dx: -8, sx: 1.08, sy: 0.96, coreOpacity: 0.4 },
};

export function ShellyRig({
  skin,
  state = "idle",
  action = null,
  death = null,
  pearlOpening = false,
  timeOfDay = "day",
  wardrobe = DEFAULT_WARDROBE,
  size = 280,
}: ShellyRigProps) {
  const { bindBone } = useShellyRigMotion(state, action, death !== null);
  const todShadow = SHADOW_BY_TOD[timeOfDay];

  const stageClass = [
    "shelly-stage",
    `shelly-state-${state}`,
    action ? `shelly-action-${action}` : "",
    death ? `shelly-death-${death}` : "",
    pearlOpening ? "shelly-pearl-opening" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={stageClass} style={{ width: size, height: size }}>
      <svg
        viewBox="0 0 320 320"
        width={size}
        height={size}
        className="shelly-svg"
        role="img"
        aria-label={`Shelly mascot (${skin} shell, ${state} state)`}
      >
        <ShellDefs />
        {/* Ground shadow — pure black, reacts to Time of Day (outer) AND state/fat/position/animation (inner bone) */}
        <g
          className="shelly-shadow-tod"
          transform={`translate(${160 + todShadow.dx} 272) scale(${todShadow.sx} ${todShadow.sy}) translate(-160 -272)`}
        >
          <g ref={bindBone("shadow")} className="shelly-shadow">
            <ellipse
              cx="160"
              cy="272"
              rx="74"
              ry="14"
              fill="#000000"
              opacity={todShadow.coreOpacity}
            />
          </g>
        </g>

        {/* Root rig */}
        <g ref={bindBone("root")} className="shelly-root">
          {/* Legs — chunky street sneakers instead of stubby baby feet */}
          <g className="shelly-legs">
            <g ref={bindBone("legL")} className="shelly-leg-left">
              <path
                d="M 134 214 L 130 248"
                fill="none"
                stroke={OUTLINE}
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              {/* Clean dark sneaker with bone sole */}
              <path
                d="M 102 258 L 106 246 L 132 246 L 136 258 Z"
                fill="#1f1f26"
                stroke={OUTLINE}
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
              <path d="M 103 258 L 135 258" stroke="#e5e5e5" strokeWidth="3.8" strokeLinecap="round" />
            </g>

            <g ref={bindBone("legR")} className="shelly-leg-right">
              <path
                d="M 186 214 L 190 248"
                fill="none"
                stroke={OUTLINE}
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              {/* Clean dark sneaker with bone sole */}
              <path
                d="M 184 258 L 188 246 L 214 246 L 218 258 Z"
                fill="#1f1f26"
                stroke={OUTLINE}
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
              <path d="M 185 258 L 217 258" stroke="#e5e5e5" strokeWidth="3.8" strokeLinecap="round" />
            </g>
          </g>

          {/* Torso / Shell */}
          <g ref={bindBone("body")} className="shelly-body">
            {/* Energy Drink Wings — rounded white angel wings */}
            {(state === "hyper" || action === "energy_boost") && (
              <g className="shelly-energy-wings">
                <g className="shelly-wing-left">
                  <path
                    d="M 94 156
                       C 68 134, 42 82, 22 92
                       C 10 98, 16 116, 30 120
                       C 16 124, 18 140, 34 142
                       C 24 148, 30 160, 48 158
                       C 44 166, 56 172, 72 164
                       C 80 162, 88 160, 94 156 Z"
                    fill="#ffffff"
                    stroke={OUTLINE}
                    strokeWidth="3.2"
                    strokeLinejoin="round"
                  />
                  {/* Soft rounded feather contour arcs */}
                  <path
                    d="M 80 146 Q 56 132, 34 114 M 76 154 Q 56 146, 38 138"
                    fill="none"
                    stroke="#e2e8f0"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </g>
                <g className="shelly-wing-right">
                  <path
                    d="M 226 156
                       C 252 134, 278 82, 298 92
                       C 310 98, 304 116, 290 120
                       C 304 124, 302 140, 286 142
                       C 296 148, 290 160, 272 158
                       C 276 166, 264 172, 248 164
                       C 240 162, 232 160, 226 156 Z"
                    fill="#ffffff"
                    stroke={OUTLINE}
                    strokeWidth="3.2"
                    strokeLinejoin="round"
                  />
                  {/* Soft rounded feather contour arcs */}
                  <path
                    d="M 240 146 Q 264 132, 286 114 M 244 154 Q 264 146, 282 138"
                    fill="none"
                    stroke="#e2e8f0"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </g>
              </g>
            )}

            {/* Left arm */}
            <g ref={bindBone("armL")} className="shelly-arm-left">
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

            {/* Top shell — keep the actual shell silhouette (poseEngine handles the modest fat scale) */}
            <g className="shelly-shell-top">
              <ShellTop skin={skin} fat={false} />

              {/* Face mounted on shell front */}
              <g className="shelly-face">
                <ShellyFaceExpressions state={state} action={action} />
                <g ref={bindBone("glasses")}>
                  <ShellyGlasses glasses={wardrobe.glasses} />
                </g>
              </g>

              {/* Hat */}
              <g ref={bindBone("hat")}>
                <ShellyHat hat={wardrobe.hat} skin={skin} />
              </g>
            </g>

            {/* Dark 3D inner shell cavity between the hinged top lid and lower shell */}
            {pearlOpening && (
              <g className="shelly-pearl-cavity">
                <path
                  d="M 76 166 Q 160 112, 244 166 Q 160 186, 76 166 Z"
                  fill="#1f1426"
                  stroke={OUTLINE}
                  strokeWidth="4.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M 94 166 Q 160 144, 226 166 Q 160 180, 94 166 Z"
                  fill="#f8e8f0"
                  opacity="0.55"
                />
                <circle
                  cx="160"
                  cy="158"
                  r="30"
                  fill="#fff3bf"
                  opacity="0.4"
                />
              </g>
            )}

            {/* Bottom shell (drawn before pearl so the leaping pearl stays cleanly in front
                of the lower shell, shirt, and pants once it emerges) */}
            <ShellBottom skin={skin} fat={false} />

            {/* Pants */}
            <ShellyPants pants={wardrobe.pants} fat={false} />

            {/* Shirt */}
            <ShellyShirt shirt={wardrobe.shirt} fat={false} />

            {/* Iridescent pearl nestled inside the open shell mouth, leaping cleanly in front */}
            {pearlOpening && (
              <g className="shelly-inner-pearl">
                <defs>
                  <radialGradient id="inner-pearl-grad" cx="32%" cy="28%" r="72%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="40%" stopColor="#ffeaf6" />
                    <stop offset="76%" stopColor="#d8e2ff" />
                    <stop offset="100%" stopColor="#b8dcff" />
                  </radialGradient>
                </defs>
                <circle
                  cx="160"
                  cy="154"
                  r="22"
                  fill="url(#inner-pearl-grad)"
                  stroke={OUTLINE}
                  strokeWidth="3.8"
                />
                <ellipse
                  cx="151"
                  cy="145"
                  rx="7"
                  ry="4"
                  transform="rotate(-28 151 145)"
                  fill="#ffffff"
                />
                <path
                  d="M 188 130 L 190 136 L 196 138 L 190 140 L 188 146 L 186 140 L 180 138 L 186 136 Z"
                  fill="#ffe066"
                />
              </g>
            )}

            {/* Right arm: 2-segment (shoulder at 238,174 + elbow at 260,194)
                so shoulder stays 100% anchored while hand reaches mouth (160,157) */}
            <g ref={bindBone("armR")} className="shelly-arm-right">
              <path
                d="M 238 174 Q 252 180, 260 194"
                fill="none"
                stroke={OUTLINE}
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              <g ref={bindBone("forearmR")} className="shelly-forearm-right">
                <path
                  d="M 260 194 Q 266 204, 264 214"
                  fill="none"
                  stroke={OUTLINE}
                  strokeWidth="7.5"
                  strokeLinecap="round"
                />
                <ShellyHeldProp action={action} />
                <circle
                  cx="264"
                  cy="214"
                  r="9.5"
                  fill="#ffe5d9"
                  stroke={OUTLINE}
                  strokeWidth="4.5"
                />
              </g>
            </g>

            {/* State-specific FX */}
            <ShellyStateEffects state={state} />

            {/* Dizzy orbiting stars mounted inside body so they stay aligned with side-to-side sway */}
            {action === "get_dizzy" && (
              <g className="fx-dizzy-stars">
                <ellipse
                  cx="160"
                  cy="44"
                  rx="58"
                  ry="14"
                  fill="none"
                  stroke="#ffd43b"
                  strokeWidth="3.2"
                  strokeDasharray="7 6"
                  opacity="0.75"
                />
                <polygon
                  points="108,36 111,43 119,43 113,48 115,55 108,51 101,55 103,48 97,43 105,43"
                  fill="#ffd43b"
                  stroke={OUTLINE}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <polygon
                  points="212,36 215,43 223,43 217,48 219,55 212,51 205,55 207,48 201,43 209,43"
                  fill="#ff8787"
                  stroke={OUTLINE}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <polygon
                  points="160,20 163,28 171,28 165,33 167,41 160,36 153,41 155,33 149,28 157,28"
                  fill="#74c0fc"
                  stroke={OUTLINE}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
              </g>
            )}
          </g>
        </g>

        {/* Action-specific props & FX */}
        <ShellyActionProps action={action} />

        {/* Death animations overlay */}
        <ShellyDeathOverlay death={death} />
      </svg>
    </div>
  );
}
