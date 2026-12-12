export const CUTE_PFP_STYLES = [
  "fun-emoji",
  "thumbs",
  "big-smile",
  "adventurer",
  "lorelei",
  "bottts-neutral",
] as const;

export type CutePfpStyle = (typeof CUTE_PFP_STYLES)[number];

const DICEBEAR_BASE = "https://api.dicebear.com/9.x";

export function buildCutePfpUrl(style: CutePfpStyle, seed: string): string {
  return `${DICEBEAR_BASE}/${style}/svg?seed=${encodeURIComponent(seed)}`;
}

export function randomCutePfpUrl(style?: CutePfpStyle): string {
  const chosenStyle =
    style ?? CUTE_PFP_STYLES[Math.floor(Math.random() * CUTE_PFP_STYLES.length)];
  const seed = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  return buildCutePfpUrl(chosenStyle, seed);
}

export function defaultPfpUrl(username: string): string {
  return buildCutePfpUrl("fun-emoji", username);
}

export function parsePfpStyle(url: string | null | undefined): CutePfpStyle {
  if (!url) return "fun-emoji";
  for (const style of CUTE_PFP_STYLES) {
    if (url.includes(`/${style}/`)) return style;
  }
  return "fun-emoji";
}
