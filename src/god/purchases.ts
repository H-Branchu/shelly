import type { GodPurchaseKind } from "../api";

/**
 * Purchases the server wants this phone to play (as if the wristband had just
 * been tapped). The avatar hook registers the handlers; until it does, nothing
 * is marked as played, so a purchase is never lost.
 */
export type PurchaseHandlers = Record<GodPurchaseKind, () => void>;

let handlers: PurchaseHandlers | null = null;

export function registerPurchaseHandlers(next: PurchaseHandlers): () => void {
  handlers = next;
  return () => {
    if (handlers === next) handlers = null;
  };
}

/** Play the purchases in order. Returns the ids that were played. */
export function playPurchases(list: { id: number; kind: GodPurchaseKind }[]): number[] {
  const current = handlers;
  if (!current) return [];
  const played: number[] = [];
  for (const p of list) {
    const play = current[p.kind];
    if (!play) continue;
    play();
    played.push(p.id);
  }
  return played;
}
