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
            {/* Left arm (behind/side) */}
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

            {/* Pants (sit over bottom shell & upper legs) */}
            <ShellyPants pants={wardrobe.pants} />

            {/* Shirt (draped over lower shell belly) */}
            <ShellyShirt shirt={wardrobe.shirt} />

            {/* Top shell (hinged group for future pearl reveal) */}
            <g className="shelly-shell-top">
              <ShellTop skin={skin} />

              {/* Face mounted on shell front */}
              <g className="shelly-face">
                {/* Rosy cheeks */}
                <ellipse
                  cx="112"
                  cy="152"
                  rx="11"
                  ry="6.5"
                  fill="#ff7aa2"
                  opacity="0.55"
                />
                <ellipse
                  cx="208"
                  cy="152"
                  rx="11"
                  ry="6.5"
                  fill="#ff7aa2"
                  opacity="0.55"
                />

                {/* Eyes */}
                <g className="shelly-eyes">
                  <g className="shelly-eye-left">
                    <ellipse cx="132" cy="138" rx="10.5" ry="12.5" fill={OUTLINE} />
                    <circle cx="128.5" cy="133.5" r="4" fill="#ffffff" />
                    <circle cx="135.5" cy="142" r="2" fill="#ffffff" opacity="0.85" />
                  </g>
                  <g className="shelly-eye-right">
                    <ellipse cx="188" cy="138" rx="10.5" ry="12.5" fill={OUTLINE} />
                    <circle cx="184.5" cy="133.5" r="4" fill="#ffffff" />
                    <circle cx="191.5" cy="142" r="2" fill="#ffffff" opacity="0.85" />
                  </g>
                </g>

                {/* Glasses */}
                <ShellyGlasses glasses={wardrobe.glasses} />

                {/* Cute kawaii smile */}
                <path
                  d="M 149 152 Q 160 164, 171 152"
                  fill="none"
                  stroke={OUTLINE}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              </g>

              {/* Hat */}
              <ShellyHat hat={wardrobe.hat} skin={skin} />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
