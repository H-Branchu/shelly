/** Instagram Stories are 9:16; 1080x1920 is the size it asks for. */
export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;

/**
 * Instagram's Stories API cannot add a real @mention sticker from code, so the
 * handle is baked into the image and also put in the caption.
 *
 * Confirmed: @beachplease is the festival's verified Instagram account. Keep it
 * overridable so a future rebrand does not require a code change.
 */
export const BEACH_PLEASE_HANDLE = import.meta.env.VITE_BEACH_PLEASE_HANDLE || "@beachplease";
export const BEACH_PLEASE_HASHTAG = "#BeachPlease";
export const STORY_CAPTION = `${BEACH_PLEASE_HANDLE} ${BEACH_PLEASE_HASHTAG}`;

/** Fully resolved (translated) text for one card. */
export type StoryCard = {
  accent: string;
  emoji: string;
  title: string;
  big: string | null;
  body: string;
  /** Optional line under the body: the crew name and size on status cards. */
  crewLine: string | null;
};

/** Shrink long names so the headline never overflows the card. */
export function bigFontSize(text: string): number {
  if (text.length <= 5) return 300;
  if (text.length <= 8) return 220;
  if (text.length <= 12) return 150;
  return 100;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Draw one card on a canvas (browser only). Everything is local: works offline. */
export function drawStoryCard(canvas: HTMLCanvasElement, card: StoryCard): void {
  canvas.width = STORY_WIDTH;
  canvas.height = STORY_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unsupported");
  const grad = ctx.createLinearGradient(0, 0, 0, STORY_HEIGHT);
  grad.addColorStop(0, card.accent);
  grad.addColorStop(1, "#14142b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);

  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "260px sans-serif";
  ctx.fillText(card.emoji, STORY_WIDTH / 2, 520);
  ctx.font = "bold 76px sans-serif";
  wrap(ctx, card.title, 900).forEach((l, i) => ctx.fillText(l, STORY_WIDTH / 2, 700 + i * 90));
  if (card.big) {
    ctx.font = `bold ${bigFontSize(card.big)}px sans-serif`;
    ctx.fillText(card.big, STORY_WIDTH / 2, 1100);
  }
  // Without a big number the card would have a hole in the middle; pull the
  // body up so it stays balanced.
  const bodyTop = card.big ? 1260 : 1060;
  ctx.font = "52px sans-serif";
  wrap(ctx, card.body, 860).forEach((l, i) => ctx.fillText(l, STORY_WIDTH / 2, bodyTop + i * 68));

  if (card.crewLine) {
    ctx.font = "600 46px sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillText(card.crewLine, STORY_WIDTH / 2, bodyTop + 150);
  }

  // Footer: the tag that makes this a Beach Please story. Kept above y=1700:
  // Instagram's viewer puts the reply bar over the last ~10% of the image, and
  // the pre-post composer covers even more.
  ctx.fillStyle = "#fff";
  ctx.font = "bold 64px sans-serif";
  ctx.fillText(BEACH_PLEASE_HANDLE, STORY_WIDTH / 2, 1620);
}

export function cardToPngBlob(card: StoryCard): Promise<Blob> {
  const canvas = document.createElement("canvas");
  drawStoryCard(canvas, card);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("png failed"))), "image/png"),
  );
}
