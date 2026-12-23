"use client";

import { cluePose, drawing, type CastId } from "@/lib/cast/cast";
import { CARDS, FRAMES, SHEET } from "@/lib/cast/poses";
import type { RoundState } from "@/lib/game/roundState";
import { shareChallenge, sharePanels } from "@/lib/game/shareCard";

/**
 * Draws the picture a player shares after the daily: the round as four comic
 * panels, on a canvas, in the browser. It shows no clue, guess or answer.
 */

const WIDTH = 600;
/** Drawn at twice the size, so it is sharp on a phone. */
const DENSITY = 2;
const PAD = 22;
const GAP = 12;
const CELL_W = (WIDTH - PAD * 2 - GAP) / 2;
const CELL_H = 262;
const TOP = 78;
const INK = "#16130f";

const FILLS = {
  sky: ["#9fd8ff", "/cast/dots-blue.svg"],
  blush: ["#ffb0c8", "/cast/dots-pink.svg"],
  sun: ["#ffe45c", "/cast/dots-yellow.svg"],
  peach: ["#ffa76b", "/cast/rays.svg"],
  mint: ["#c4f2d3", "/cast/dots-green.svg"],
  ash: ["#e3ddd0", "/cast/dots-grey.svg"],
} as const;
const CLUE_FILLS = ["sky", "blush", "sun", "peach"] as const;

const BURST =
  "M60 0L70.7 13.2L86.0 5.9L89.9 22.5L106.9 22.6L103.2 39.2L118.5 46.6L108.0 60.0L118.5 73.4L103.2 80.8L106.9 97.4L89.9 97.5L86.0 114.1L70.7 106.8L60.0 120.0L49.3 106.8L34.0 114.1L30.1 97.5L13.1 97.4L16.8 80.8L1.5 73.4L12.0 60.0L1.5 46.6L16.8 39.2L13.1 22.6L30.1 22.5L34.0 5.9L49.3 13.2Z";
const SCRIBBLE =
  "M14 40C20 14 30 16 32 34S44 56 50 34S62 14 68 34S80 56 86 34S98 16 106 34";

async function load(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

export interface SharePictureInput {
  who: CastId;
  dailyNumber: number;
  round: RoundState;
  clueCount: number;
}

/** The picture as a PNG, or null where the browser can't draw it. */
export async function drawSharePicture(input: SharePictureInput): Promise<Blob | null> {
  const { who, dailyNumber, round, clueCount } = input;
  const rows = Math.ceil(clueCount / 2);
  const height = TOP + rows * CELL_H + (rows - 1) * GAP + 86;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * DENSITY;
  canvas.height = height * DENSITY;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // The page's own font, by the name next/font gave it.
  const family = getComputedStyle(document.body).fontFamily;
  const font = (weight: number, size: number) => `${weight} ${size}px ${family}`;
  await Promise.all([800, 700].map((w) => document.fonts.load(font(w, 40)).catch(() => [])));

  const panels = sharePanels(round, clueCount).map((kind, i) => {
    const pose = cluePose(i, clueCount);
    switch (kind) {
      case "won":
        return { kind, art: drawing(who, "win"), fill: FILLS.sky };
      case "lost":
        return { kind, art: drawing(who, "lost"), fill: FILLS.ash };
      case "missed":
        return { kind, art: drawing(who, "miss"), fill: FILLS.mint };
      case "unopened":
        return { kind, art: drawing(who, "p"), fill: null };
      case "read":
        return { kind, art: drawing(who, `${pose + 1}` as "1"), fill: FILLS[CLUE_FILLS[pose]] };
    }
  });
  const art = await Promise.all(panels.map((p) => load(p.art)));
  const dots = await Promise.all(panels.map((p) => (p.fill ? load(p.fill[1]) : null)));

  ctx.scale(DENSITY, DENSITY);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.fillStyle = INK;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.font = font(800, 46);
  ctx.fillText("Triveal", PAD, 58);
  ctx.font = font(700, 24);
  ctx.textAlign = "right";
  ctx.fillText(`No. ${dailyNumber}`, WIDTH - PAD, 58);

  panels.forEach((panel, i) => {
    const x = PAD + (i % 2) * (CELL_W + GAP);
    const y = TOP + Math.floor(i / 2) * (CELL_H + GAP);
    const cell = new Path2D();
    cell.roundRect(x + 2.5, y + 2.5, CELL_W - 5, CELL_H - 5, 5);

    ctx.save();
    ctx.clip(cell);
    const pattern = dots[i];
    if (panel.fill && pattern) {
      ctx.fillStyle = panel.fill[0];
      ctx.fillRect(x, y, CELL_W, CELL_H);
      if (panel.fill === FILLS.peach) {
        ctx.drawImage(pattern, x + CELL_W / 2 - 150, y + CELL_H * 0.4 - 150, 300, 300);
      } else {
        for (let dx = 0; dx < CELL_W; dx += 13) ctx.drawImage(pattern, x + dx, y + CELL_H - 300, 13, 300);
      }
    }

    // From here on, in the drawing's own units, standing on the panel's floor.
    const won = panel.kind === "won";
    const sheet = won ? { width: 440, height: 440 } : SHEET;
    const scale = won ? 0.57 : 0.62;
    ctx.translate(x + CELL_W / 2, y + CELL_H - 2);
    ctx.scale(scale, scale);
    ctx.translate(-sheet.width / 2, -sheet.height);
    ctx.drawImage(art[i], 0, 0, sheet.width, sheet.height);
    if (won) drawScore(ctx, who, round.score, font);
    if (panel.kind === "missed") {
      const card = CARDS[who];
      ctx.translate(card.x + SHEET.left, card.y + SHEET.top);
      ctx.rotate((card.turn * Math.PI) / 180);
      ctx.scale(card.width / 120, 80 / 70);
      ctx.translate(-60, -35);
      ctx.strokeStyle = card.ink ?? INK;
      ctx.lineWidth = 8;
      ctx.stroke(new Path2D(SCRIBBLE));
    }
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.stroke(cell);
    ctx.fillStyle = INK;
    ctx.fillRect(x, y, 32, 32);
    ctx.fillStyle = "#ffffff";
    ctx.font = font(800, 22);
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), x + 16, y + 24);
  });

  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  const line = shareChallenge(round, who);
  let size = 25;
  do ctx.font = font(800, size--);
  while (size > 16 && ctx.measureText(line).width > WIDTH - PAD * 2);
  ctx.fillText(line, WIDTH / 2, height - 32);

  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

/** The points, in the frame the character is holding up. */
function drawScore(
  ctx: CanvasRenderingContext2D,
  who: CastId,
  score: number,
  font: (weight: number, size: number) => string,
) {
  const frame = FRAMES[who];
  ctx.save();
  ctx.translate(frame.x + frame.width / 2, frame.y + frame.height / 2);
  ctx.save();
  ctx.scale(1.5, 1.5);
  ctx.translate(-60, -60);
  const burst = new Path2D(BURST);
  ctx.fillStyle = "#ffffff";
  ctx.fill(burst);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.stroke(burst);
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.font = font(800, 63);
  ctx.fillText(`+${score}`, 0, 12);
  ctx.font = font(700, 27);
  ctx.fillText(score === 1 ? "point" : "points", 0, 44);
  ctx.restore();
}
