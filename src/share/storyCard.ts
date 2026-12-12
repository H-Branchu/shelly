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
  /** Fallback art when the Shelly rig cannot be drawn. */
  title: string;
  big: string | null;
  body: string;
  /** Optional line under the body: the crew name and size on status cards. */
  crewLine: string | null;
};

/**
 * Same look as the app (theme.css): near-black canvas, neon green as the one
 * loud colour, heavy uppercase Montserrat, hairline neon frame, glowing pill.
 */
const STORY_BG = "#050509";
const STORY_NEON = "#00ff00";
const STORY_INK = "#f5f5f7";
const STORY_FONT = '"Montserrat Variable", system-ui, sans-serif';
const font = (weight: number, px: number) => `${weight} ${px}px ${STORY_FONT}`;

/** Shrink long names so the headline never overflows the card. */
export function bigFontSize(text: string): number {
  if (text.length <= 5) return 220;
  if (text.length <= 8) return 170;
  if (text.length <= 12) return 120;
  return 88;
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

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Letter-spaced text, like the app's uppercase labels (canvas has no CSS letter-spacing everywhere). */
function spaced(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, spacing: number) {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let x = cx - total / 2;
  const align = ctx.textAlign;
  ctx.textAlign = "left";
  chars.forEach((c, i) => {
    ctx.fillText(c, x, y);
    x += widths[i] + spacing;
  });
  ctx.textAlign = align;
}

/** Four-pointed sparkle, like the ones that fly off the number in Wrapped. */
function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

/** A big soft blob of colour, the still version of Wrapped's drifting ones. */
function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `${color}${alpha}`);
  g.addColorStop(1, `${color}00`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/**
 * The Wrapped backdrop frozen into the image: outer space, with stars, a
 * ringed planet, a moon, a comet and the festival name in outline.
 */
function drawBackdrop(ctx: CanvasRenderingContext2D, accent: string, shellyY: number) {
  blob(ctx, 120, 260, 900, accent, "55");
  blob(ctx, 1000, 1700, 900, STORY_NEON, "26");
  blob(ctx, 300, 1250, 620, accent, "22");

  // stars, in the same spots every time
  let seed = 7;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 150; i++) {
    const r = 1 + rand() * 3.2;
    ctx.fillStyle = ["#ffffff", "#cfe8ff", STORY_NEON][Math.floor(rand() * 3)];
    ctx.globalAlpha = 0.35 + rand() * 0.65;
    ctx.beginPath();
    ctx.arc(rand() * STORY_WIDTH, rand() * STORY_HEIGHT, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // the ringed planet, top right, in the slide's colour
  const px = 900;
  const py = 400;
  const pr = 150;
  const ring = (from: number, to: number) => {
    ctx.strokeStyle = "rgba(0, 255, 0, 0.6)";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.ellipse(px, py, pr * 1.75, pr * 0.42, (-18 * Math.PI) / 180, from, to);
    ctx.stroke();
  };
  ring(Math.PI, Math.PI * 2); // the far half, behind the planet
  const fill = ctx.createRadialGradient(px - 50, py - 60, 10, px, py, pr);
  fill.addColorStop(0, "#ffffff");
  fill.addColorStop(0.25, accent);
  fill.addColorStop(1, "#050509");
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.fill();
  ring(0, Math.PI); // the near half, in front

  // a cratered moon, bottom left
  ctx.fillStyle = "#1b2a1f";
  ctx.strokeStyle = "rgba(0, 255, 0, 0.8)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(130, 1330, 96, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#0c140e";
  ctx.lineWidth = 3;
  for (const [x, y, r] of [[100, 1300, 22], [160, 1350, 30], [118, 1385, 13]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // a comet
  const tail = ctx.createLinearGradient(140, 760, 420, 610);
  tail.addColorStop(0, "#ffffff");
  tail.addColorStop(0.3, accent);
  tail.addColorStop(1, `${accent}00`);
  ctx.strokeStyle = tail;
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(140, 760);
  ctx.lineTo(420, 610);
  ctx.stroke();
  ctx.lineCap = "butt";

  // a soft glow under Shelly
  ctx.lineWidth = 4;
  for (let i = 0; i < 2; i++) {
    ctx.strokeStyle = `${accent}${["40", "22"][i]}`;
    ctx.beginPath();
    ctx.arc(STORY_WIDTH / 2, shellyY, 330 + i * 150, 0, Math.PI * 2);
    ctx.stroke();
  }

  // the festival name in outline, running across at an angle
  ctx.save();
  ctx.translate(STORY_WIDTH / 2, STORY_HEIGHT / 2);
  ctx.rotate((-9 * Math.PI) / 180);
  ctx.font = font(900, 150);
  ctx.textAlign = "center";
  ctx.lineWidth = 3;
  const band = "BEACH, PLEASE! ✦ SHELLY ✦ BEACH, PLEASE! ✦ SHELLY";
  [-760, -20, 720].forEach((y, i) => {
    ctx.strokeStyle = i === 1 ? "rgba(0, 255, 0, 0.16)" : `${accent}30`;
    ctx.strokeText(band, (i - 1) * 260, y);
  });
  ctx.restore();

  // a few sparkles
  const spots: [number, number, number][] = [
    [150, 470, 26], [930, 380, 34], [880, 1180, 22], [190, 1080, 30], [990, 840, 18], [110, 1460, 20],
  ];
  spots.forEach(([x, y, r], i) => {
    ctx.fillStyle = i % 2 ? STORY_NEON : accent;
    sparkle(ctx, x, y, r);
  });

  // darken the very edges, so the frame and footer read clearly
  const v = ctx.createRadialGradient(STORY_WIDTH / 2, STORY_HEIGHT / 2, 600, STORY_WIDTH / 2, STORY_HEIGHT / 2, 1250);
  v.addColorStop(0, "rgba(5, 5, 9, 0)");
  v.addColorStop(1, "rgba(5, 5, 9, 0.7)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
}

/**
 * Draw one card on a canvas (browser only). Everything is local: works offline.
 * `shelly` is the real rig as an image (see shellySnapshot.ts); without it the
 * card falls back to the slide's emoji.
 */
export function drawStoryCard(
  canvas: HTMLCanvasElement,
  card: StoryCard,
  shelly: CanvasImageSource | null = null,
): void {
  canvas.width = STORY_WIDTH;
  canvas.height = STORY_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unsupported");
  const cx = STORY_WIDTH / 2;

  ctx.fillStyle = STORY_BG;
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
  drawBackdrop(ctx, card.accent, 760);

  // Hairline neon frame, like the app's cards.
  ctx.strokeStyle = "rgba(0, 255, 0, 0.35)";
  ctx.lineWidth = 3;
  roundRect(ctx, 48, 48, STORY_WIDTH - 96, STORY_HEIGHT - 96, 56);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  // Brand line.
  ctx.fillStyle = STORY_NEON;
  ctx.font = font(800, 34);
  spaced(ctx, "SHELLY × BEACH, PLEASE!", cx, 160, 6);

  // Title: heavy uppercase, like the app's headings.
  ctx.fillStyle = STORY_INK;
  ctx.font = font(900, 78);
  ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
  ctx.shadowBlur = 24;
  const titleLines = wrap(ctx, card.title.toUpperCase(), 900).slice(0, 3);
  titleLines.forEach((l, i) => ctx.fillText(l, cx, 290 + i * 88));
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";

  // Shelly herself, on a neon spotlight puddle.
  // A longer title takes room from Shelly, so everything below stays put.
  const art = 600 - (titleLines.length - 1) * 88;
  const artTop = 300 + titleLines.length * 88;
  ctx.fillStyle = "rgba(0, 255, 0, 0.10)";
  ctx.beginPath();
  ctx.ellipse(cx, artTop + art * 0.86, art * 0.36, art * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  if (shelly) ctx.drawImage(shelly, cx - art / 2, artTop, art, art);

  let y = artTop + art + 40;
  if (card.big) {
    const size = bigFontSize(card.big);
    ctx.font = font(900, size);
    const w = Math.min(940, ctx.measureText(card.big).width + 120);
    ctx.save();
    ctx.translate(cx, y + size * 0.45);
    ctx.rotate((-4 * Math.PI) / 180);
    ctx.fillStyle = `${card.accent}38`;
    roundRect(ctx, -w / 2, -size * 0.55, w, size * 1.02, 28);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = STORY_NEON;
    ctx.shadowColor = "rgba(0, 255, 0, 0.55)";
    ctx.shadowBlur = 48;
    ctx.fillText(card.big, cx, y + size * 0.78);
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";
    y += size * 0.78 + 70;
  } else {
    y += 30;
  }

  ctx.fillStyle = "#d4d4dc";
  ctx.font = font(600, 46);
  const bodyLines = wrap(ctx, card.body, 860).slice(0, 3);
  bodyLines.forEach((l, i) => ctx.fillText(l, cx, y + i * 60));
  y += bodyLines.length * 60;

  if (card.crewLine) {
    ctx.fillStyle = STORY_INK;
    ctx.font = font(800, 40);
    spaced(ctx, card.crewLine.toUpperCase(), cx, y + 30, 3);
  }

  // Footer: the glowing neon pill with the tag that makes this a Beach Please
  // story. Kept above y=1700: Instagram's viewer puts the reply bar over the
  // last ~10% of the image, and the pre-post composer covers even more.
  ctx.font = font(900, 56);
  const pillW = Math.max(520, ctx.measureText(BEACH_PLEASE_HANDLE).width + 140);
  const pillH = 116;
  const pillY = 1560;
  ctx.shadowColor = "rgba(0, 255, 0, 0.45)";
  ctx.shadowBlur = 40;
  ctx.fillStyle = STORY_NEON;
  roundRect(ctx, cx - pillW / 2, pillY, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";
  ctx.fillStyle = STORY_BG;
  ctx.textBaseline = "middle";
  ctx.fillText(BEACH_PLEASE_HANDLE, cx, pillY + pillH / 2 + 2);
  ctx.textBaseline = "alphabetic";
}

/** Canvas only uses a web font that is already loaded; ask for it first. */
async function loadStoryFonts(): Promise<void> {
  try {
    await Promise.all([
      document.fonts.load(font(900, 78)),
      document.fonts.load(font(600, 46)),
      document.fonts.load(font(800, 34)),
    ]);
  } catch {
    // system font fallback is fine
  }
}

export async function cardToPngBlob(card: StoryCard, shelly: CanvasImageSource | null = null): Promise<Blob> {
  await loadStoryFonts();
  const canvas = document.createElement("canvas");
  drawStoryCard(canvas, card, shelly);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("png failed"))), "image/png"),
  );
}
