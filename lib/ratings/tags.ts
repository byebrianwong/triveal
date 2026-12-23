/**
 * What a player can add after picking a face: how hard the question felt, and
 * any quick options that fit.
 *
 * Fun and difficulty are asked separately because they are separate. An easy
 * question can be fun, and a hard one can be dull. The difficulty answers use
 * the same words as a question's own `difficulty` label, so the two can be
 * compared.
 *
 * Each option is here because it leads to a specific edit, which `fix` spells
 * out for the review page. Before adding one, check that you would do something
 * different when a player picks it. If not, the note field already covers it.
 *
 * Pure data and helpers: no React, no Supabase.
 */

import type { Difficulty } from "@/lib/game/types";
import type { RatingValue } from "./types";

/** The answers to "How hard was it?". A rating has one of these at most. */
export const DIFFICULTY_TAGS = ["easy", "medium", "hard"] as const satisfies readonly Difficulty[];

export const RATING_TAG_KEYS = [
  ...DIFFICULTY_TAGS,
  "dull-clue",
  "similar-clues",
  "confusing",
  "obscure-answer",
  "great-clue",
  "learned-something",
  "fun-topic",
  // Offered with every face, so they come last: praise leads after a good face.
  "wrong-fact",
  "answer-rejected",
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
  /**
   * "problem" options go with the bad and okay faces, "praise" with good.
   * "difficulty" goes with every face and is asked as its own question.
   */
  kind: "problem" | "praise" | "difficulty";
  /** A problem that a player can report even on a question they enjoyed. */
  anyFace?: true;
  /** Follow-up question, for options that are about particular clues. */
  askClue?: string;
  /** What to do about it. Shown on the review page. */
  fix: string;
  /** Shown instead of `fix` when everyone who picked this gave a good face. */
  ifLiked?: string;
}

export const TAG_INFO: Record<RatingTag, TagInfo> = {
  easy: {
    label: "Easy",
    kind: "difficulty",
    fix: "Swap the clue they solved on for a lesser-known fact.",
    ifLiked: "Keep it. It works as a warm-up.",
  },
  medium: {
    label: "Medium",
    kind: "difficulty",
    fix: "The difficulty is right, so look for more surprising facts.",
    ifLiked: "Keep it, and write more like it.",
  },
  hard: {
    label: "Hard",
    kind: "difficulty",
    fix: "Make clues 3 and 4 point more clearly at the answer, or retire the question.",
    ifLiked: "Keep it.",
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
    anyFace: true,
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
    anyFace: true,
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
  "fun-topic": {
    label: "Fun topic",
    kind: "praise",
    fix: "Write more questions like this one.",
  },
};

/**
 * Options that have since been renamed. Stored ratings, and ratings remembered
 * in a player's browser, may still use the old names.
 */
const RENAMED = new Map<string, RatingTag>([
  ["too-easy", "easy"],
  ["right-difficulty", "medium"],
  ["too-hard", "hard"],
]);

/** Upper bound on a clue number from the browser. Questions have 4 clues today. */
const MAX_CLUE_NUMBER = 10;

export function isClueNumber(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_CLUE_NUMBER;
}

export function isRatingTag(value: unknown): value is RatingTag {
  return typeof value === "string" && (RATING_TAG_KEYS as readonly string[]).includes(value);
}

function isDifficultyTag(tag: RatingTag): tag is Difficulty {
  return TAG_INFO[tag].kind === "difficulty";
}

function goesWith(tag: RatingTag, rating: RatingValue): boolean {
  const { kind, anyFace } = TAG_INFO[tag];
  if (kind === "difficulty" || anyFace) return true;
  return kind === (rating === "good" ? "praise" : "problem");
}

/**
 * The quick options worth offering for this face and this round. Two are left
 * out when they can't apply: clues can't be too similar if you saw only one,
 * and no answer was turned away if you never guessed wrong. Difficulty is left
 * out too, because it is asked as its own question.
 */
export function tagsToOffer(
  rating: RatingValue,
  round: { cluesSeen: number; wrongGuesses: number },
): RatingTag[] {
  return RATING_TAG_KEYS.filter((tag) => {
    if (isDifficultyTag(tag) || !goesWith(tag, rating)) return false;
    if (tag === "similar-clues") return round.cluesSeen > 1;
    if (tag === "answer-rejected") return round.wrongGuesses > 0;
    return true;
  });
}

/**
 * Pick or unpick an option. Picking a difficulty replaces the one picked
 * before. If the player saw only one clue, an option about a clue must mean
 * that one, so it is filled in rather than asked.
 */
export function toggleTag(tags: RatingTags, tag: RatingTag, cluesSeen: number): RatingTags {
  const next = { ...tags };
  if (next[tag]) {
    delete next[tag];
    return next;
  }
  if (isDifficultyTag(tag)) for (const other of DIFFICULTY_TAGS) delete next[other];
  next[tag] = TAG_INFO[tag].askClue && cluesSeen === 1 ? [1] : [];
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

/**
 * Drops options that don't go with this face, e.g. after changing bad to good.
 * The difficulty stays: it is true whichever face goes with it.
 */
export function tagsForRating(tags: RatingTags, rating: RatingValue): RatingTags {
  return Object.fromEntries(
    Object.entries(tags).filter(([tag]) => goesWith(tag as RatingTag, rating)),
  );
}

/**
 * Turns untrusted input (a server action argument, a stored row, what a browser
 * remembered) into valid tags. Old names become the current ones. Unknown
 * options, impossible clue numbers and a second difficulty are dropped.
 */
export function parseTags(raw: unknown): RatingTags {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const tags: RatingTags = {};
  for (const [key, clues] of Object.entries(raw)) {
    const tag = RENAMED.get(key) ?? key;
    if (!isRatingTag(tag)) continue;
    if (isDifficultyTag(tag) && DIFFICULTY_TAGS.some((d) => tags[d])) continue;
    const valid = TAG_INFO[tag].askClue && Array.isArray(clues) ? clues.filter(isClueNumber) : [];
    tags[tag] = [...new Set(valid)].sort((a, b) => a - b);
  }
  return tags;
}
