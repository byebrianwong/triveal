// @vitest-environment jsdom

/**
 * Who hosts the daily, and when that changes. A finished round is a record,
 * so it keeps its character. An unfinished one goes by the visit: come back
 * after an hour and somebody else is filling in.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { localDateString } from "@/lib/game/daily";
import { HISTORY_KEY, resetHistoryCache } from "./historyStore";
import { HOST_KEY } from "./hostStore";
import { DailyGame, ROUND_KEY } from "./DailyGame";

// The real module is a "use server" file that reaches for the question bank.
vi.mock("@/app/actions", () => ({
  fetchDailyPuzzle: vi.fn(),
  checkGuess: vi.fn(),
  revealAnswer: vi.fn(),
  fetchAnswerInfo: vi.fn(),
  rateQuestion: vi.fn(),
  commentOnRating: vi.fn(),
}));

import { checkGuess, fetchAnswerInfo, fetchDailyPuzzle, revealAnswer } from "@/app/actions";

const HOUR = 60 * 60 * 1000;

const saved = (key: string) => JSON.parse(localStorage.getItem(key) ?? "null");
const hostedBy = (who: string, ago = 0) =>
  localStorage.setItem(HOST_KEY, JSON.stringify({ who, at: Date.now() - ago }));

async function openDaily(onEnterPractice = () => {}) {
  await act(async () => {
    render(<DailyGame onEnterPractice={onEnterPractice} onEnterParty={() => {}} onOpenHistory={() => {}} />);
  });
}

async function guess(text: string) {
  fireEvent.change(screen.getByRole("textbox", { name: "Your answer" }), { target: { value: text } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Guess" }));
  });
}

beforeEach(() => {
  localStorage.clear();
  resetHistoryCache();
  vi.mocked(fetchDailyPuzzle).mockResolvedValue({
    questionId: "salt",
    category: "Food",
    difficulty: "medium",
    clueCount: 4,
    clues: ["Clue one", "Clue two", "Clue three", "Clue four"],
    dateStr: localDateString(),
    dailyNumber: 7,
  });
  vi.mocked(fetchAnswerInfo).mockResolvedValue(null);
  vi.mocked(revealAnswer).mockResolvedValue({ answer: "Salt" });
});

afterEach(cleanup);

describe("DailyGame's character", () => {
  it("carries on with the character of a visit still going", async () => {
    hostedBy("squirrel", HOUR / 2);
    await openDaily();
    expect(screen.getByPlaceholderText("Tell the squirrel")).toBeTruthy();
    expect(screen.queryByText(/filling in/)).toBeNull();
  });

  it("brings someone new after an hour, who says so until the first move", async () => {
    hostedBy("squirrel", 2 * HOUR);
    await openDaily();
    expect(screen.queryByPlaceholderText("Tell the squirrel")).toBeNull();
    expect(screen.getByText(/is filling in for the squirrel\./)).toBeTruthy();

    vi.mocked(checkGuess).mockResolvedValue({ correct: false, kind: "none", close: false });
    await guess("Pepper");
    expect(saved(HOST_KEY).fillingInFor).toBeUndefined();
  });

  it("saves the character with a finished round and in the history", async () => {
    hostedBy("sheep");
    await openDaily();
    vi.mocked(checkGuess).mockResolvedValue({ correct: true, kind: "exact", close: false });
    await guess("Salt");

    expect(saved(ROUND_KEY(localDateString()))).toMatchObject({ status: "won", host: "sheep" });
    expect(saved(HISTORY_KEY)[0].host).toBe("sheep");
  });

  it("reopens a finished round with the character it had", async () => {
    hostedBy("pig");
    localStorage.setItem(
      ROUND_KEY(localDateString()),
      JSON.stringify({
        clueIndex: 0,
        wrongGuesses: [],
        status: "won",
        solvedClueIndex: 0,
        score: 10,
        host: "reindeer",
      }),
    );
    await openDaily();
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "Fun" }));
    expect(screen.getByText("The reindeer has been told.")).toBeTruthy();
    // Looking at an old result is not a new visit.
    expect(saved(HOST_KEY).who).toBe("pig");
  });
});

describe("after the daily", () => {
  it("offers more questions first, then sharing", async () => {
    const playMore = vi.fn();
    await openDaily(playMore);
    vi.mocked(checkGuess).mockResolvedValue({ correct: true, kind: "exact", close: false });
    await guess("Salt");

    const more = screen.getByRole("button", { name: /^Play more questions/ });
    const share = screen.getByRole("button", { name: "Share" });
    expect(more.compareDocumentPosition(share) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    fireEvent.click(more);
    expect(playMore).toHaveBeenCalledTimes(1);
  });
});
