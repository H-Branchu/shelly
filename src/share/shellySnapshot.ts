import { createElement } from "react";
import { ShellyRig } from "../shelly/ShellyRig";
import type { ShellSkinId, ShellyBaseState } from "../shelly/types";

/**
 * The story card shows the real Shelly rig, not an emoji. The rig is a React
 * SVG, so it is rendered to markup, turned into a standalone SVG image and
 * drawn on the canvas. All local: it works offline like the rest of the card.
 */

/**
 * The state tints live in shelly.css, which a standalone SVG image cannot see.
 * Only the static ones matter for a still picture (the sunburn red is the
 * point of a sunburnt Shelly); the animated FX are drawn at their resting pose.
 */
const STATE_TINTS = `
.shelly-state-sunburnt .shell-part { filter: sepia(0.55) saturate(2.5) hue-rotate(-28deg) brightness(0.96); }
.shelly-state-sad .shell-part { filter: saturate(0.72) brightness(0.95); }
.shelly-state-dry .shell-part { filter: sepia(0.35) saturate(0.55) brightness(1.03); }
`;

/**
 * Turn ShellyRig's rendered markup (a wrapper div around an <svg>) into a
 * standalone SVG document that an <img> can load. Returns null if there is no
 * <svg> in it.
 */
export function standaloneShellySvg(markup: string, state: ShellyBaseState): string | null {
  const start = markup.indexOf("<svg");
  const end = markup.lastIndexOf("</svg>");
  if (start < 0 || end < start) return null;
  let svg = markup.slice(start, end + "</svg>".length);
  // The open tag: add the namespace an image needs, and the state class the
  // tint rules hang off (in the app it sits on the wrapper div).
  svg = svg.replace(/^<svg\b/, `<svg xmlns="http://www.w3.org/2000/svg"`);
  svg = svg.replace(/^(<svg\b[^>]*?)\bclass="([^"]*)"/, `$1class="$2 shelly-state-${state}"`);
  const openEnd = svg.indexOf(">") + 1;
  return `${svg.slice(0, openEnd)}<style>${STATE_TINTS}</style>${svg.slice(openEnd)}`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("shelly image failed"));
    img.src = src;
  });
}

/**
 * Shelly as an image, ready for `drawImage`. Null on any failure: the card
 * then falls back to the emoji rather than not sharing at all.
 *
 * react-dom/server is imported lazily so it only loads when someone actually
 * makes a story.
 */
export async function renderShellyImage(
  state: ShellyBaseState,
  skin: ShellSkinId = "scallop",
  size = 640,
): Promise<HTMLImageElement | null> {
  try {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const markup = renderToStaticMarkup(createElement(ShellyRig, { skin, state, size }));
    const svg = standaloneShellySvg(markup, state);
    if (!svg) return null;
    return await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  } catch {
    return null;
  }
}
