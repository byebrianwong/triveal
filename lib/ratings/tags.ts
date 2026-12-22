/**
 * The quick options a player can pick after rating a question.
 *
 * Each option is here because it leads to a specific edit, which `fix` spells
 * out for the review page. Before adding one, check that you would do something
 * different when a player picks it. If not, the note field already covers it.
 *
 * Pure data and helpers: no React, no Supabase.
 */

import type { RatingValue } from "./types";

export const RATING_TAG_KEYS = [
  "too-easy",
  "too-hard",
  "dull-clue",
  "similar-clues",
  "confusing",
  "wrong-fact",
  "obscure-answer",
  "answer-rejected",
  "great-clue",
  "learned-something",
  "right-difficulty",
  "fun-topic",
] as const;
export type RatingTag = (typeof RATING_TAG_KEYS)[number];

/**
 * The options picked for one rating. A key being present means the option was
 * picked; its value lists the clue numbers (1-based) it is about, and is empty
 * when the player named none.
 */
export type RatingTags = Partial<Record<RatingTag, number[]>>;

export interface TagInfo {
  /** Button text. */
  label: string;
  /** "problem" options go with the bad and okay faces, "praise" with good. */
  kind: "problem" | "praise";
  /** Follow-up question, for options that are about particular clues. */
  askClue?: string;
  /** What to do about it. Shown on the review page. */
  fix: string;
  /** An option that contradicts this one. Picking either drops the other. */
  opposite?: RatingTag;
}

export const TAG_INFO: Record<RatingTag, TagInfo> = {
  "too-easy": {
    label: "Too easy",
    kind: "problem",
    askClue: "Which clue gave it away?",
    fix: "Swap the clue that gave it away for a lesser-known fact.",
    opposite: "too-hard",
  },
  "too-hard": {
    label: "Too hard",
    kind: "problem",
    fix: "Make clues 3 and 4 point more clearly at the answer.",
    opposite: "too-easy",
  },
  "dull-clue": {
    label: "Boring clue",
    kind: "problem",
    askClue: "Which clue was boring?",
    fix: "Replace the clue with a more surprising fact.",
  },
  "similar-clues": {
    label: "Clues too similar",
    kind: "problem",
    askClue: "Which clues were too similar?",
    fix: "Rewrite one of the clues to cover a different angle.",
  },
  confusing: {
    label: "Confusing wording",
    kind: "problem",
    askClue: "Which clue was confusing?",
    fix: "Reword the clue.",
  },
  "wrong-fact": {
    label: "Wrong fact",
    kind: "problem",
    askClue: "Which clue is wrong?",
    fix: "Check the clue against a source, then correct or replace it.",
  },
  "obscure-answer": {
    label: "Never heard of it",
    kind: "problem",
    fix: "The answer may be too obscure. Consider retiring the question.",
  },
  "answer-rejected": {
    label: "My answer should count",
    kind: "problem",
    fix: "If one of these guesses is right, add it as an alias.",
  },
  "great-clue": {
    label: "Great clue",
    kind: "praise",
    askClue: "Which clue was great?",
    fix: "Keep this clue, and use it as a model for new ones.",
  },
  "learned-something": {
    label: "Learned something",
    kind: "praise",
    askClue: "Which clue taught you something?",
    fix: "Keep this fact if you edit the question.",
  },
  "right-difficulty": {
    label: "Just hard enough",
    kind: "praise",
    fix: "Leave the difficulty alone.",
  },
  "fun-topic": {
    label: "Fun topic",
    kind: "praise",
    fix: "Write more questions like this one.",
  },
};

/** Upper bound on a clue number from the browser. Questions have 4 clues today. */
const MAX_CLUE_NUMBER = 10;

export function isClueNumber(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_CLUE_NUMBER;
}

export function isRatingTag(value: unknown): value is RatingTag {
  return typeof value === "string" && (RATING_TAG_KEYS as readonly string[]).includes(value);
}

function kindFor(rating: RatingValue): TagInfo["kind"] {
  return rating === "good" ? "praise" : "problem";
}

/**
 * The options worth offering for this face and this round. Two are left out
 * when they can't apply: clues can't be too similar if you saw only one, and no
 * answer was turned away if you never guessed wrong.
 */
export function tagsToOffer(
  rating: RatingValue,
  round: { cluesSeen: number; wrongGuesses: number },
): RatingTag[] {
  return RATING_TAG_KEYS.filter((tag) => {
    if (TAG_INFO[tag].kind !== kindFor(rating)) return false;
    if (tag === "similar-clues") return round.cluesSeen > 1;
    if (tag === "answer-rejected") return round.wrongGuesses > 0;
    return true;
  });
}

/**
 * Pick or unpick an option. If the player saw only one clue, an option about a
 * clue must mean that one, so it is filled in rather than asked.
 */
export function toggleTag(tags: RatingTags, tag: RatingTag, cluesSeen: number): RatingTags {
  const next = { ...tags };
  if (next[tag]) {
    delete next[tag];
    return next;
  }
  const { askClue, opposite } = TAG_INFO[tag];
  if (opposite) delete next[opposite];
  next[tag] = askClue && cluesSeen === 1 ? [1] : [];
  return next;
}

/** Pick or unpick a clue number for an option that is already picked. */
export function toggleClue(tags: RatingTags, tag: RatingTag, clue: number): RatingTags {
  const clues = tags[tag];
  if (!clues) return tags;
  return {
    ...tags,
    [tag]: clues.includes(clue)
      ? clues.filter((c) => c !== clue)
      : [...clues, clue].sort((a, b) => a - b),
  };
}

/** Drops options that don't go with this face, e.g. after changing bad to good. */
export function tagsForRating(tags: RatingTags, rating: RatingValue): RatingTags {
  return Object.fromEntries(
    Object.entries(tags).filter(([tag]) => TAG_INFO[tag as RatingTag].kind === kindFor(rating)),
  );
}

/**
 * Turns untrusted input (a server action argument, a stored row) into valid
 * tags. Unknown options and impossible clue numbers are dropped.
 */
export function parseTags(raw: unknown): RatingTags {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const tags: RatingTags = {};
  for (const [tag, clues] of Object.entries(raw)) {
    if (!isRatingTag(tag)) continue;
    const valid = TAG_INFO[tag].askClue && Array.isArray(clues) ? clues.filter(isClueNumber) : [];
    tags[tag] = [...new Set(valid)].sort((a, b) => a - b);
  }
  return tags;
}
