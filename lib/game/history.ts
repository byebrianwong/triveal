/**
 * Play history: one entry per finished round (daily or practice), kept so a
 * player can look back at what they answered and what each one scored.
 *
 * Pure logic only. The client stores the list in localStorage (see
 * components/historyStore.ts).
 *
 * A "session" is not stored. It is worked out from the timestamps: rounds
 * played with less than SESSION_GAP_MS between them belong to one session.
 * So a session survives a page reload or a trip back to the daily, and a
 * player who comes back the next day starts a new one.
 */

import type { CastId } from "@/lib/cast/cast";
import type { RoundState, WrongGuess } from "./roundState";

export type HistoryMode = "daily" | "practice";

export interface HistoryEntry {
  questionId: string;
  mode: HistoryMode;
  /** When the round finished, in ms since the epoch. */
  playedAt: number;
  category: string;
  answer: string;
  won: boolean;
  score: number;
  /** 0-based clue the solve landed on; null when not solved. */
  solvedClueIndex: number | null;
  clueCount: number;
  /**
   * Only the clues the player reached before the round ended. The result
   * screen also shows the rest after a solve, but they are not stored here.
   */
  cluesSeen: string[];
  wrongGuesses: WrongGuess[];
  /** Set for daily rounds, e.g. 32 for "Daily No. 32". */
  dailyNumber?: number;
  /** The character who hosted. Missing on rounds from before there were any. */
  host?: CastId;
}

/** Rounds further apart than this start a new session. */
export const SESSION_GAP_MS = 60 * 60 * 1000;

/**
 * Oldest entries are dropped past this many. Each entry is well under 1 KB,
 * so this stays far below the browser's ~5 MB storage limit.
 */
export const MAX_HISTORY_ENTRIES = 500;

export interface RoundSummaryInput {
  questionId: string;
  mode: HistoryMode;
  category: string;
  clues: string[];
  answer: string;
  round: RoundState;
  playedAt: number;
  dailyNumber?: number;
  host?: CastId;
}

/** Build the history entry for a finished round. */
export function entryFromRound(input: RoundSummaryInput): HistoryEntry {
  const { round } = input;
  const entry: HistoryEntry = {
    questionId: input.questionId,
    mode: input.mode,
    playedAt: input.playedAt,
    category: input.category,
    answer: input.answer,
    won: round.status === "won",
    score: round.score,
    solvedClueIndex: round.solvedClueIndex,
    clueCount: input.clues.length,
    cluesSeen: input.clues.slice(0, round.clueIndex + 1),
    wrongGuesses: round.wrongGuesses,
  };
  if (input.dailyNumber != null) entry.dailyNumber = input.dailyNumber;
  if (input.host) entry.host = input.host;
  return entry;
}

/**
 * Add an entry, oldest first, capped at MAX_HISTORY_ENTRIES. A daily that is
 * already in the list is not added again (each daily counts once, like the
 * streak).
 */
export function addEntry(entries: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  if (
    entry.mode === "daily" &&
    entries.some((e) => e.mode === "daily" && e.questionId === entry.questionId && e.dailyNumber === entry.dailyNumber)
  ) {
    return entries;
  }
  const next = [...entries, entry];
  return next.length > MAX_HISTORY_ENTRIES ? next.slice(next.length - MAX_HISTORY_ENTRIES) : next;
}

export interface Totals {
  played: number;
  solved: number;
  points: number;
}

export function totals(entries: readonly HistoryEntry[]): Totals {
  return {
    played: entries.length,
    solved: entries.filter((e) => e.won).length,
    points: entries.reduce((sum, e) => sum + e.score, 0),
  };
}

export interface Session extends Totals {
  startedAt: number;
  endedAt: number;
  /** Oldest first. */
  entries: HistoryEntry[];
}

/** Split the history into sessions, newest session first. */
export function groupSessions(entries: readonly HistoryEntry[], gapMs = SESSION_GAP_MS): Session[] {
  const sorted = [...entries].sort((a, b) => a.playedAt - b.playedAt);
  const groups: HistoryEntry[][] = [];
  for (const e of sorted) {
    const last = groups[groups.length - 1];
    if (last && e.playedAt - last[last.length - 1].playedAt < gapMs) last.push(e);
    else groups.push([e]);
  }
  return groups
    .map((g) => ({
      ...totals(g),
      startedAt: g[0].playedAt,
      endedAt: g[g.length - 1].playedAt,
      entries: g,
    }))
    .reverse();
}

/**
 * The session still open at `now`: the newest one, if its last round was
 * less than `gapMs` ago. Otherwise empty, because the next round starts a
 * new session.
 */
export function currentSessionEntries(
  entries: readonly HistoryEntry[],
  now: number,
  gapMs = SESSION_GAP_MS,
): HistoryEntry[] {
  const [newest] = groupSessions(entries, gapMs);
  if (!newest || now - newest.endedAt >= gapMs) return [];
  return newest.entries;
}
