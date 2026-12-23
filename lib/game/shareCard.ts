/**
 * Spoiler-free sharing, as text and as the panels of a picture. Both show how
 * the round went — never the answer, a guess or any clue text. The picture is
 * drawn in components/comic/sharePicture.ts.
 *
 *   Triveal No. 142 — solved on clue 2
 *   ✕★··  7 pts · streak 8
 */

import type { RoundState } from "./roundState";

export interface ShareInput {
  dailyNumber: number;
  round: RoundState;
  clueCount: number;
  streak: number;
  url?: string;
}

export function buildShareGlyphs(round: RoundState, clueCount: number): string {
  const glyphs: string[] = [];
  const missed = new Set(round.wrongGuesses.map((g) => g.clueIndex));
  for (let i = 0; i < clueCount; i++) {
    if (round.status === "won" && round.solvedClueIndex === i) glyphs.push("★");
    else if (missed.has(i)) glyphs.push("✕");
    else glyphs.push("·");
  }
  return glyphs.join("");
}

export function buildShareText(input: ShareInput): string {
  const { dailyNumber, round, clueCount, streak, url } = input;
  const headline =
    round.status === "won"
      ? `solved on clue ${(round.solvedClueIndex ?? 0) + 1}`
      : "not today";
  const glyphs = buildShareGlyphs(round, clueCount);
  const scoreBit = round.status === "won" ? `${round.score} pts` : "0 pts";
  const streakBit = streak > 0 ? ` · streak ${streak}` : "";
  const lines = [
    `Triveal No. ${dailyNumber} — ${headline}`,
    `${glyphs}  ${scoreBit}${streakBit}`,
  ];
  if (url) lines.push(url);
  return lines.join("\n");
}

/** What one panel of the share picture shows. */
export type SharePanel =
  /** Solved here. */
  | "won"
  /** The last panel of a round nobody solved. */
  | "lost"
  /** A wrong guess was made here. The picture scribbles it out. */
  | "missed"
  /** Read and passed. */
  | "read"
  /** Never opened. */
  | "unopened";

/** The round as panels, one per clue. Holds no clue, guess or answer text. */
export function sharePanels(round: RoundState, clueCount: number): SharePanel[] {
  const missed = new Set(round.wrongGuesses.map((g) => g.clueIndex));
  return Array.from({ length: clueCount }, (_, i) => {
    if (round.status === "won" && i === round.solvedClueIndex) return "won";
    if (round.status !== "won" && i === clueCount - 1) return "lost";
    if (i > round.clueIndex) return "unopened";
    return missed.has(i) ? "missed" : "read";
  });
}

/** The line under the share picture. */
export function shareChallenge(round: RoundState, who: string): string {
  return round.status === "won"
    ? `Got it on clue ${(round.solvedClueIndex ?? 0) + 1}. Can you beat the ${who}?`
    : `The ${who} won today. Your turn.`;
}
