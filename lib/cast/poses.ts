/**
 * Measurements of the drawings in public/cast: where a speech balloon can sit
 * over each pose, where a wrong guess is lettered, and the shape of the frame
 * that holds the answer's picture.
 *
 * Clue, miss and lost poses are drawn on a 440 x 366 sheet whose origin is
 * inset by (24, 44). Win poses are 440 x 440 with the origin at the corner.
 */

import type { CastId } from "./cast";

export const SHEET = { width: 440, height: 366, left: 24, top: 44 } as const;

/** The y of the bottom edge of a clue drawing. */
const SHEET_BOTTOM = SHEET.height - SHEET.top;

export type SpeakingPose = 1 | 2 | 3 | 4 | "miss";

interface Mouth {
  /** Where the tip of the balloon's tail goes, next to the mouth. */
  x: number;
  y: number;
  /** The lowest the balloon may hang without covering the face. */
  hang: number;
  /** The tail leaves the balloon to the right of its tip, not the left. */
  rootRight?: boolean;
}

export const MOUTHS: Record<CastId, Record<SpeakingPose, Mouth>> = {
  goose: {
    1: { x: 98, y: 22, hang: 12 },
    2: { x: 120, y: 58, hang: 26 },
    3: { x: 72, y: 190, hang: 122 },
    4: { x: 64, y: 30, hang: 4 },
    miss: { x: 232, y: 58, hang: 28, rootRight: true },
  },
  toaster: {
    1: { x: 100, y: 132, hang: 44 },
    2: { x: 304, y: 132, hang: 50, rootRight: true },
    3: { x: 270, y: 140, hang: 112, rootRight: true },
    4: { x: 78, y: 112, hang: 22 },
    miss: { x: 96, y: 166, hang: 18 },
  },
  snowman: {
    1: { x: 126, y: 84, hang: -4 },
    2: { x: 118, y: 108, hang: 4 },
    3: { x: 124, y: 168, hang: 70 },
    4: { x: 126, y: 184, hang: 88 },
    miss: { x: 280, y: 96, hang: 4, rootRight: true },
  },
  squirrel: {
    1: { x: 104, y: 122, hang: 46 },
    2: { x: 70, y: 112, hang: 14 },
    3: { x: 134, y: 140, hang: 28 },
    4: { x: 256, y: 96, hang: 34, rootRight: true },
    miss: { x: 138, y: 108, hang: 46 },
  },
  pig: {
    1: { x: 214, y: 128, hang: 66, rootRight: true },
    2: { x: 190, y: 44, hang: -6 },
    3: { x: 124, y: 156, hang: 104 },
    4: { x: 212, y: 108, hang: 42, rootRight: true },
    miss: { x: 254, y: 122, hang: 60, rootRight: true },
  },
  sheep: {
    1: { x: 78, y: 118, hang: 74 },
    2: { x: 100, y: 96, hang: 24 },
    3: { x: 80, y: 172, hang: 104 },
    4: { x: 84, y: 100, hang: 62 },
    miss: { x: 70, y: 114, hang: 66 },
  },
  reindeer: {
    1: { x: 228, y: 118, hang: 2, rootRight: true },
    2: { x: 194, y: 122, hang: 4 },
    3: { x: 198, y: 140, hang: 46, rootRight: true },
    4: { x: 234, y: 124, hang: 0, rootRight: true },
    miss: { x: 278, y: 132, hang: 44, rootRight: true },
  },
};

/** The sign, toast or label a wrong guess is written on in the "miss" pose. */
export const CARDS: Record<
  CastId,
  { x: number; y: number; turn: number; width: number; ink?: string }
> = {
  goose: { x: 90, y: 138, turn: -5, width: 142 },
  toaster: { x: 196, y: 98, turn: 0, width: 104, ink: "#fff1d6" },
  snowman: { x: 86, y: 172, turn: -5, width: 124 },
  squirrel: { x: 84, y: 179, turn: -6, width: 112 },
  pig: { x: 82, y: 185, turn: -6, width: 108 },
  sheep: { x: 256, y: 178, turn: 7, width: 126 },
  reindeer: { x: 78, y: 138, turn: -4, width: 116 },
};

/** The frame held up in the "win" pose: its outline and the box around it. */
export const FRAMES: Record<
  CastId,
  { path: string; x: number; y: number; width: number; height: number }
> = {
  goose: { path: "M250 82C302 82 364 176 364 262C364 322 324 378 250 378C176 378 136 322 136 262C136 176 198 82 250 82Z", x: 136, y: 82, width: 228, height: 296 },
  toaster: { path: "M105.6 241V130.0C48.4 101.4 77.0 27 151.4 27H288.6C363.0 27 391.6 101.4 334.4 130.0V241Z", x: 74, y: 27, width: 292, height: 214 },
  snowman: { path: "M156 230a128 128 0 1 0 256 0a128 128 0 1 0 -256 0Z", x: 156, y: 102, width: 256, height: 256 },
  squirrel: { path: "M126 176C122 300 180 352 246 380C312 352 370 300 366 176Z", x: 124, y: 176, width: 244, height: 204 },
  pig: { path: "M98 252a122 122 0 1 0 244 0a122 122 0 1 0 -244 0Z", x: 98, y: 130, width: 244, height: 244 },
  sheep: { path: "M150 190a126 112 0 1 0 252 0a126 112 0 1 0 -252 0Z", x: 150, y: 78, width: 252, height: 224 },
  reindeer: { path: "M104 164a116 116 0 1 0 232 0a116 116 0 1 0 -232 0Z", x: 104, y: 48, width: 232, height: 232 },
};

/** Below this scale a drawing is too small to read, so the panel drops it. */
export const MIN_SCALE = 0.26;

export interface PanelSize {
  /** Inside the border, in px. */
  width: number;
  height: number;
  /** The balloon's height with all its text showing. */
  balloon: number;
}

export interface PanelLayout {
  /** Scale of the drawing, or 0 when there is no room for it. */
  scale: number;
  /** Distance from the panel's bottom edge to the balloon's. */
  hang: number;
  /** SVG path of the balloon's tail, from the balloon's bottom left corner. */
  tail: string;
  /** Covers the balloon's border where the tail joins it. */
  tailJoin: string;
}

/** Space kept clear at the panel's top and sides, around the balloon. */
export const BALLOON_INSET = 10;

/**
 * Fit a drawing under its balloon. The balloon keeps its full height and the
 * drawing takes what is left, so a long clue on a small phone gets a smaller
 * character rather than smaller print.
 */
export function layoutPanel(
  who: CastId,
  pose: SpeakingPose,
  size: PanelSize,
  /** Space under the drawing, for the caption. */
  floor: number,
): PanelLayout {
  const mouth = MOUTHS[who][pose];
  const room = size.height - BALLOON_INSET - size.balloon - floor;
  const scale = Math.min(size.width / 400, 1.15, room / (SHEET_BOTTOM - mouth.hang));
  if (scale < MIN_SCALE) return { scale: 0, hang: BALLOON_INSET, tail: "", tailJoin: "" };

  // The tail is drawn in px from the balloon's left edge, 14px in from the
  // panel's: its inset plus its border.
  const tipX = Math.round(size.width / 2 + (mouth.x + SHEET.left - SHEET.width / 2) * scale - 14);
  const tipY = Math.round((mouth.y - mouth.hang) * scale + 2);
  const root = Math.max(44, Math.min(size.width - 78, tipX + (mouth.rootRight ? 26 : -26)));
  const tail =
    `M${root - 15} -5C${root - 13} ${tipY * 0.5} ${(root - 10 + tipX) / 2} ${tipY * 0.85} ${tipX} ${tipY}` +
    `C${(root + 30 + tipX) / 2} ${tipY * 0.85} ${root + 16} ${tipY * 0.5} ${root + 17} -5`;
  return {
    scale,
    hang: Math.round(floor + (SHEET_BOTTOM - mouth.hang) * scale),
    tail,
    tailJoin: `M${root - 13} -2H${root + 15}`,
  };
}

export interface Lettering {
  text: string;
  /** Font size in drawing units. */
  size: number;
}

/** Size a wrong guess so its longest word fits across the card. */
export function letterGuess(who: CastId, guess: string): Lettering {
  const text = guess.length > 38 ? `${guess.slice(0, 36).trimEnd()}…` : guess;
  const most = guess.length <= 7 ? 32 : guess.length <= 14 ? 25 : guess.length <= 24 ? 20 : 16;
  const longestWord = Math.max(1, ...text.split(/[ -]/).map((w) => w.length));
  // A letter of this font is at most about 0.69 of its size across.
  const fits = CARDS[who].width / (0.69 * longestWord);
  return { text, size: Math.floor(Math.max(8, Math.min(most, fits))) };
}
