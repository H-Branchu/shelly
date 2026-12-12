import type {
  ShellSkinId,
  ShellyActionAnimation,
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
import { useShellyRigMotion } from "./useShellyRigMotion";
import "./shelly.css";

interface ShellyRigProps {
  skin: ShellSkinId;
  state?: ShellyBaseState;
  action?: ShellyActionAnimation | null;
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

function ShellyFaceExpressions({
  state,
  action,
}: {
  state: ShellyBaseState;
  action: ShellyActionAnimation | null;
}) {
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
      {action === "eat_food" ? (
        <ellipse
          cx="160"
          cy="157"
          rx="9.5"
          ry="10.5"
          fill="#ff758f"
          stroke={OUTLINE}
          strokeWidth="4"
          className="shelly-mouth-open"
        />
      ) : action === "drink_water" || action === "drink_potion" ? (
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

function ShellyHeldProp({ action }: { action: ShellyActionAnimation | null }) {
  if (!action) return null;

  // Mounted directly at Shelly's right hand center (264, 214)
  // so it moves and rotates 100% in sync with the 2-segment arm.
  return (
    <g className="shelly-held-prop" transform="translate(264 214)">
      {action === "drink_water" && (
        <g className="prop-water-cup">
          {/* Glass shifted left & slightly up so Shelly's hand grips the right side,
              leaving the whole front of the glass & draining water 100% visible */}
          <g transform="translate(-14 -2)">
            {/* Normal-size bent striped straw */}
            <path
              d="M 2 -16 L 5 -35 L -16 -35"
              fill="none"
              stroke="#ff6b8b"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 2 -16 L 5 -35 L -16 -35"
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
    </g>
  );
}

export function ShellyRig({
  skin,
  state = "idle",
  action = null,
  wardrobe = DEFAULT_WARDROBE,
  size = 280,
}: ShellyRigProps) {
  const { bindBone } = useShellyRigMotion(state, action);

  const stageClass = [
    "shelly-stage",
    `shelly-state-${state}`,
    action ? `shelly-action-${action}` : "",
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

        {/* Ground shadow */}
        <g ref={bindBone("shadow")} className="shelly-shadow">
          <ellipse
            cx="160"
            cy="272"
            rx="68"
            ry="13"
            fill="#2b1d2e"
            opacity="0.14"
          />
        </g>

        {/* Root rig */}
        <g ref={bindBone("root")} className="shelly-root">
          {/* Legs */}
          <g className="shelly-legs">
            <g ref={bindBone("legL")} className="shelly-leg-left">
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

            <g ref={bindBone("legR")} className="shelly-leg-right">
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
          <g ref={bindBone("body")} className="shelly-body">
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

            {/* Bottom shell */}
            <ShellBottom skin={skin} fat={state === "fat"} />

            {/* Pants */}
            <ShellyPants pants={wardrobe.pants} fat={state === "fat"} />

            {/* Shirt */}
            <ShellyShirt shirt={wardrobe.shirt} fat={state === "fat"} />

            {/* Top shell */}
            <g className="shelly-shell-top">
              <ShellTop skin={skin} fat={state === "fat"} />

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
      </svg>
    </div>
  );
}
