import { describe, expect, it } from "vitest";
import {
  MAX_HISTORY_ENTRIES,
  SESSION_GAP_MS,
  addEntry,
  currentSessionEntries,
  entryFromRound,
  groupSessions,
  totals,
  type HistoryEntry,
} from "./history";
import type { RoundState } from "./roundState";

const CLUES = ["c1", "c2", "c3", "c4"];
const MIN = 60 * 1000;

function entry(playedAt: number, score: number, over: Partial<HistoryEntry> = {}): HistoryEntry {
  return {
    questionId: `q${playedAt}`,
    mode: "practice",
    playedAt,
    category: "Science",
    answer: "Octopus",
    won: score > 0,
    score,
    solvedClueIndex: score > 0 ? 0 : null,
    clueCount: 4,
    cluesSeen: ["c1"],
    wrongGuesses: [],
    ...over,
  };
}

describe("entryFromRound", () => {
  it("keeps only the clues the player reached", () => {
    const round: RoundState = {
      clueIndex: 1,
      wrongGuesses: [{ clueIndex: 0, guess: "squid" }],
      status: "won",
      solvedClueIndex: 1,
      score: 7,
    };
    const e = entryFromRound({
      questionId: "octopus",
      mode: "practice",
      category: "Animals",
      clues: CLUES,
      answer: "Octopus",
      round,
      playedAt: 1000,
    });
    expect(e.cluesSeen).toEqual(["c1", "c2"]);
    expect(e.clueCount).toBe(4);
    expect(e.won).toBe(true);
    expect(e.score).toBe(7);
    expect(e.wrongGuesses).toEqual([{ clueIndex: 0, guess: "squid" }]);
    expect("dailyNumber" in e).toBe(false);
  });

  it("records a loss with zero points", () => {
    const round: RoundState = { clueIndex: 3, wrongGuesses: [], status: "lost", solvedClueIndex: null, score: 0 };
    const e = entryFromRound({
      questionId: "x",
      mode: "daily",
      category: "History",
      clues: CLUES,
      answer: "X",
      round,
      playedAt: 1,
      dailyNumber: 32,
    });
    expect(e.won).toBe(false);
    expect(e.score).toBe(0);
    expect(e.cluesSeen).toHaveLength(4);
    expect(e.dailyNumber).toBe(32);
  });
});

describe("addEntry", () => {
  it("appends and caps the list, dropping the oldest", () => {
    let list: HistoryEntry[] = [];
    for (let i = 0; i < MAX_HISTORY_ENTRIES + 3; i++) list = addEntry(list, entry(i, 1));
    expect(list).toHaveLength(MAX_HISTORY_ENTRIES);
    expect(list[0].playedAt).toBe(3);
  });

  it("does not record the same daily twice", () => {
    const d = entry(1, 8, { mode: "daily", questionId: "q", dailyNumber: 5 });
    const once = addEntry([], d);
    expect(addEntry(once, { ...d, playedAt: 2 })).toBe(once);
  });

  it("records the same practice question again", () => {
    const p = entry(1, 8, { questionId: "q" });
    expect(addEntry(addEntry([], p), { ...p, playedAt: 2 })).toHaveLength(2);
  });
});

describe("sessions", () => {
  const list = [
    entry(0, 10),
    entry(20 * MIN, 0),
    entry(50 * MIN, 6),
    // A gap of more than an hour starts a new session.
    entry(50 * MIN + SESSION_GAP_MS + 1, 4),
  ];

  it("groups rounds by gaps, newest session first", () => {
    const sessions = groupSessions(list);
    expect(sessions).toHaveLength(2);
    expect(sessions[0]).toMatchObject({ played: 1, solved: 1, points: 4 });
    expect(sessions[1]).toMatchObject({ played: 3, solved: 2, points: 16 });
  });

  it("sorts entries by time even when stored out of order", () => {
    const sessions = groupSessions([list[2], list[0], list[1]]);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].entries.map((e) => e.playedAt)).toEqual([0, 20 * MIN, 50 * MIN]);
  });

  it("the current session is the newest one while it is still open", () => {
    const last = list[3].playedAt;
    expect(currentSessionEntries(list, last + 10 * MIN)).toEqual([list[3]]);
    expect(currentSessionEntries(list, last + SESSION_GAP_MS)).toEqual([]);
    expect(currentSessionEntries([], 0)).toEqual([]);
  });

  it("totals add points and count solves", () => {
    expect(totals(list)).toEqual({ played: 4, solved: 3, points: 20 });
  });
});
