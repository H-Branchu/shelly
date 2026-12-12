/** The god panel lives at `#/god` (or `?god=1`) so it needs no server routing. */
export function isGodRoute(loc: { hash: string; search: string }): boolean {
  return loc.hash === "#/god" || loc.hash.startsWith("#/god/") || /[?&]god=1\b/.test(loc.search);
}
