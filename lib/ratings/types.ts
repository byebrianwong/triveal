/**
 * Post-round question feedback: three faces for how fun it was (stored as
 * bad / okay / good), then how hard it was, quick options (both in tags.ts) and
 * an optional note. A rating also records how the round went: the mode, whether
 * and on which clue the player solved it, and what they guessed wrong. The
 * player does nothing extra for those.
 *
 * Pure types and helpers only — no React, no Supabase, same rule as lib/game.
 */

import type { RatingTags } from "./tags";

export const RATING_VALUES = ["bad", "okay", "good"] as const;
export type RatingValue = (typeof RATING_VALUES)[number];

export const RATING_MODES = ["daily", "practice"] as const;
export type RatingMode = (typeof RATING_MODES)[number];

/** Comments are a footnote, not an essay; anything longer is cut server-side. */
export const MAX_COMMENT_LENGTH = 500;

/** Limits on the wrong guesses stored with a rating. The answer box stops at 80 characters. */
export const MAX_WRONG_GUESSES = 10;
export const MAX_GUESS_LENGTH = 80;

export function isRatingValue(value: unknown): value is RatingValue {
  return typeof value === "string" && (RATING_VALUES as readonly string[]).includes(value);
}

export function isRatingMode(value: unknown): value is RatingMode {
  return typeof value === "string" && (RATING_MODES as readonly string[]).includes(value);
}

/** bad/okay/good as −1/0/+1, so a question's ratings average to a score. */
export function ratingScore(rating: RatingValue): number {
  return rating === "good" ? 1 : rating === "bad" ? -1 : 0;
}

/** One submitted rating. `questionId` is a local bank slug or a Supabase uuid. */
export interface RatingRecord {
  id: string;
  questionId: string;
  rating: RatingValue;
  comment: string | null;
  mode: RatingMode;
  /** Whether the rater solved the round they are rating. */
  solved: boolean;
  /** The difficulty and quick options picked, with the clues each one is about. */
  tags: RatingTags;
  /** 1-based clue the rater solved on. Null if unsolved, or if the rating predates this field. */
  solvedClue: number | null;
  /** What the rater guessed wrong, in order. */
  wrongGuesses: string[];
  /** ISO timestamp. */
  createdAt: string;
}

/** A rating being written; the store fills in id and createdAt. */
export interface NewRating {
  questionId: string;
  rating: RatingValue;
  mode: RatingMode;
  solved: boolean;
  tags: RatingTags;
  solvedClue: number | null;
  wrongGuesses: string[];
}

/** The parts of a rating a player can change after sending it. */
export type RatingPatch = Partial<Pick<RatingRecord, "rating" | "comment" | "tags">>;
