import { createElement } from "react";
import { AstroRig } from "../astro/AstroRig";
import { getOutfit } from "../shelly/outfit";
import type { ShellyBaseState } from "../shelly/types";

/**
 * The story card shows the real astronaut, not an emoji. He is a React SVG, so
 * he is rendered to markup, turned into a standalone SVG image and drawn on
 * the canvas. All local: it works offline like the rest of the card.
 */

/**
 * Turn AstroRig's rendered markup into a standalone, square SVG document that
 * an <img> can load. Returns null if there is no <svg> in it.
 */
export function standaloneShellySvg(markup: string, size = 640): string | null {
  const start = markup.indexOf("<svg");
  const end = markup.lastIndexOf("</svg>");
  if (start < 0 || end < start) return null;
  let svg = markup.slice(start, end + "</svg>".length);
  // An image needs the namespace and a real size; the card draws him in a square.
  svg = svg.replace(/^<svg\b/, `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"`);
  svg = svg.replace('viewBox="0 0 320 340"', 'viewBox="-10 0 340 340"');
  // The mood colour is a CSS variable in the app; bake it in so the picture does not depend on one.
  const tint = /--tint:\s*(#[0-9a-fA-F]{3,8})/.exec(svg)?.[1];
  return tint ? svg.split("var(--tint)").join(tint) : svg;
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
export async function renderShellyImage(state: ShellyBaseState, size = 640): Promise<HTMLImageElement | null> {
  try {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const markup = renderToStaticMarkup(createElement(AstroRig, { state, action: null, wardrobe: getOutfit() }));
    const svg = standaloneShellySvg(markup, size);
    if (!svg) return null;
    return await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  } catch {
    return null;
  }
}
