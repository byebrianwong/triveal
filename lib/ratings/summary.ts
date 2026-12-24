/**
 * Rolling up raw ratings into a per-question verdict for the review page.
 *
 * Deliberately done in memory rather than as a SQL aggregate: the two stores
 * (Supabase and the local file) then share one implementation, and the volume
 * is tiny — this is one person reviewing a few hundred questions, not a
 * dashboard over millions of rows.
 */

import { RATING_TAG_KEYS, type RatingTag } from "./tags";
import { ratingScore, type RatingRecord, type RatingValue } from "./types";

export interface RatingComment {
  text: string;
  rating: RatingValue;
  mode: string;
  createdAt: string;
}

/** How often one difficulty or quick option was picked for a question. */
export interface TagCount {
  tag: RatingTag;
  count: number;
  /** How many of those raters gave a bad or okay face. */
  notGood: number;
  /**
   * Clue number (1-based) → how many raters said the option is about that clue.
   * For "easy" it is the clue they solved on, which is probably the one that
   * gave the answer away. Players aren't asked.
   */
  clues: Record<number, number>;
}

export interface QuestionRatingSummary {
  questionId: string;
  counts: Record<RatingValue, number>;
  total: number;
  /** Mean of −1/0/+1 across every rating: −1 is unanimously bad, +1 unanimously good. */
  score: number;
  /** How many raters solved the round — a "bad" from someone who lost reads differently. */
  solved: number;
  /** Clue number (1-based) → how many raters solved on it. Older ratings don't say. */
  solvedOnClue: Record<number, number>;
  /** Difficulties and quick options picked, most common first. */
  tags: TagCount[];
  /** Wrong guesses by raters who said their answer should count, without repeats. */
  disputedGuesses: string[];
  comments: RatingComment[];
  /** ISO timestamp of the most recent rating. */
  lastRatedAt: string;
}

export type SummarySort = "worst" | "best" | "recent" | "most";

function increment(counts: Record<number, number>, key: number) {
  counts[key] = (counts[key] ?? 0) + 1;
}

function addTags(s: QuestionRatingSummary, r: RatingRecord) {
  for (const tag of RATING_TAG_KEYS) {
    const clues = r.tags[tag];
    if (!clues) continue;
    let entry = s.tags.find((t) => t.tag === tag);
    if (!entry) {
      entry = { tag, count: 0, notGood: 0, clues: {} };
      s.tags.push(entry);
    }
    entry.count += 1;
    if (r.rating !== "good") entry.notGood += 1;
    for (const clue of clues) increment(entry.clues, clue);
    if (tag === "easy" && r.solvedClue !== null) increment(entry.clues, r.solvedClue);
  }
  if (r.tags["answer-rejected"]) {
    s.disputedGuesses = [...new Set([...s.disputedGuesses, ...r.wrongGuesses])];
  }
}

export function summarize(records: RatingRecord[]): QuestionRatingSummary[] {
  const byQuestion = new Map<string, QuestionRatingSummary>();

  for (const r of records) {
    let s = byQuestion.get(r.questionId);
    if (!s) {
      s = {
        questionId: r.questionId,
        counts: { bad: 0, okay: 0, good: 0 },
        total: 0,
        score: 0,
        solved: 0,
        solvedOnClue: {},
        tags: [],
        disputedGuesses: [],
        comments: [],
        lastRatedAt: r.createdAt,
      };
      byQuestion.set(r.questionId, s);
    }
    s.counts[r.rating] += 1;
    s.total += 1;
    s.score += ratingScore(r.rating);
    if (r.solved) s.solved += 1;
    if (r.solvedClue !== null) increment(s.solvedOnClue, r.solvedClue);
    addTags(s, r);
    if (r.comment) {
      s.comments.push({
        text: r.comment,
        rating: r.rating,
        mode: r.mode,
        createdAt: r.createdAt,
      });
    }
    if (r.createdAt > s.lastRatedAt) s.lastRatedAt = r.createdAt;
  }

  for (const s of byQuestion.values()) {
    s.score = s.total ? s.score / s.total : 0;
    s.comments.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    s.tags.sort((a, b) => b.count - a.count);
  }

  return [...byQuestion.values()];
}

/**
 * Order summaries for the review page. `worst`/`best` sort by score with the
 * rating count as the tiebreak, so a question three people called bad outranks
 * one lone thumbs-down rather than being buried under it.
 */
export function sortSummaries(
  summaries: QuestionRatingSummary[],
  sort: SummarySort,
): QuestionRatingSummary[] {
  const sorted = [...summaries];
  switch (sort) {
    case "best":
      sorted.sort((a, b) => b.score - a.score || b.total - a.total);
      break;
    case "recent":
      sorted.sort((a, b) => (a.lastRatedAt < b.lastRatedAt ? 1 : -1));
      break;
    case "most":
      sorted.sort((a, b) => b.total - a.total || a.score - b.score);
      break;
    case "worst":
    default:
      sorted.sort((a, b) => a.score - b.score || b.total - a.total);
      break;
  }
  return sorted;
}

/** Only the questions where someone picked this option. */
export function withTag(
  summaries: QuestionRatingSummary[],
  tag: RatingTag,
): QuestionRatingSummary[] {
  return summaries.filter((s) => s.tags.some((t) => t.tag === tag));
}

/** Totals for the review page header. */
export function overallTotals(summaries: QuestionRatingSummary[]) {
  const counts: Record<RatingValue, number> = { bad: 0, okay: 0, good: 0 };
  const tags: Partial<Record<RatingTag, number>> = {};
  let comments = 0;
  for (const s of summaries) {
    counts.bad += s.counts.bad;
    counts.okay += s.counts.okay;
    counts.good += s.counts.good;
    comments += s.comments.length;
    for (const { tag, count } of s.tags) tags[tag] = (tags[tag] ?? 0) + count;
  }
  return {
    counts,
    /** Quick option → how many ratings picked it, across every question. */
    tags,
    comments,
    questions: summaries.length,
    ratings: counts.bad + counts.okay + counts.good,
  };
}
