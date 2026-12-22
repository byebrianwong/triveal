import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Question } from "@/lib/game/types";
import type { RatingRecord } from "./types";

vi.mock("./store", () => ({ listRatings: vi.fn() }));
vi.mock("@/lib/questions/source", () => ({ getQuestionById: vi.fn() }));

import { listRatings } from "./store";
import { getQuestionById } from "@/lib/questions/source";
import { buildReview } from "./review";

const ratings = vi.mocked(listRatings);
const question = vi.mocked(getQuestionById);

function rating(questionId: string, extra: Partial<RatingRecord> = {}): RatingRecord {
  return {
    id: `r-${questionId}`,
    questionId,
    rating: "bad",
    comment: null,
    mode: "daily",
    solved: false,
    tags: {},
    solvedClue: null,
    wrongGuesses: [],
    createdAt: "2026-08-04T00:00:00.000Z",
    ...extra,
  };
}

function venus(clues: Question["clues"], decoys: Question["decoys"] = []): Question {
  return {
    id: "venus",
    answer: "Venus",
    answerCanonical: "venus",
    answerAliases: [],
    category: "Space",
    difficulty: "easy",
    clues,
    decoys,
  };
}

const FOUR_CLUES: Question["clues"] = [1, 2, 3, 4].map((position) => ({
  position,
  text: `clue ${position}`,
}));

beforeEach(() => {
  ratings.mockReset();
  question.mockReset();
});

describe("buildReview", () => {
  it("lists a question's clues hardest-first, whatever order they arrive in", async () => {
    ratings.mockResolvedValue([rating("venus")]);
    question.mockResolvedValue(
      venus([
        { position: 3, text: "third" },
        { position: 1, text: "first" },
        { position: 4, text: "fourth" },
        { position: 2, text: "second" },
      ]),
    );

    const { rows } = await buildReview("worst");

    expect(rows[0].clues).toEqual(["first", "second", "third", "fourth"]);
    expect(rows[0].answer).toBe("Venus");
    expect(rows[0].category).toBe("Space");
  });

  it("orders decoys by the clue that kills them", async () => {
    ratings.mockResolvedValue([rating("venus")]);
    question.mockResolvedValue(
      venus(FOUR_CLUES, [
        { text: "Jupiter", eliminatedByClue: 3 },
        { text: "Mercury", eliminatedByClue: 1 },
        { text: "Mars", eliminatedByClue: 2 },
      ]),
    );

    const { rows } = await buildReview("worst");

    expect(rows[0].decoys).toEqual([
      { text: "Mercury", eliminatedByClue: 1 },
      { text: "Mars", eliminatedByClue: 2 },
      { text: "Jupiter", eliminatedByClue: 3 },
    ]);
  });

  it("flags a decoy no clue ever rules out, and sorts it last", async () => {
    ratings.mockResolvedValue([rating("venus")]);
    question.mockResolvedValue(
      venus(FOUR_CLUES, [
        // 0 is what Supabase stores when the column is null; 9 is past the
        // last clue. Neither names a clue that can eliminate anything.
        { text: "never-killed", eliminatedByClue: 0 },
        { text: "off-the-end", eliminatedByClue: 9 },
        { text: "killed-late", eliminatedByClue: 4 },
      ]),
    );

    const { rows } = await buildReview("worst");

    expect(rows[0].decoys).toEqual([
      { text: "killed-late", eliminatedByClue: 4 },
      { text: "never-killed", eliminatedByClue: null },
      { text: "off-the-end", eliminatedByClue: null },
    ]);
  });

  it("still shows the ratings when the question has left the bank", async () => {
    ratings.mockResolvedValue([rating("retired-question")]);
    question.mockResolvedValue(null);

    const { rows } = await buildReview("worst");

    expect(rows).toHaveLength(1);
    expect(rows[0].answer).toBeNull();
    expect(rows[0].clues).toEqual([]);
    expect(rows[0].decoys).toEqual([]);
    expect(rows[0].summary.total).toBe(1);
  });

  it("orders rows by the requested sort", async () => {
    ratings.mockResolvedValue([
      rating("loved", { rating: "good" }),
      rating("hated", { rating: "bad" }),
    ]);
    question.mockResolvedValue(venus([{ position: 1, text: "only clue" }]));

    const worst = await buildReview("worst");
    const best = await buildReview("best");

    expect(worst.rows.map((r) => r.summary.questionId)).toEqual(["hated", "loved"]);
    expect(best.rows.map((r) => r.summary.questionId)).toEqual(["loved", "hated"]);
  });

  it("filters to one quick option without changing the totals", async () => {
    ratings.mockResolvedValue([
      rating("easy", { tags: { "too-easy": [1] } }),
      rating("hard", { tags: { "too-hard": [] } }),
    ]);
    question.mockResolvedValue(null);

    const { rows, totals } = await buildReview("worst", "too-easy");

    expect(rows.map((r) => r.summary.questionId)).toEqual(["easy"]);
    expect(totals.questions).toBe(2);
    expect(totals.tags).toEqual({ "too-easy": 1, "too-hard": 1 });
  });

  it("pairs each row with its own question, not another row's", async () => {
    ratings.mockResolvedValue([
      rating("loved", { rating: "good" }),
      rating("hated", { rating: "bad" }),
    ]);
    question.mockImplementation(async (id: string) =>
      id === "loved"
        ? { ...venus([{ position: 1, text: "loved clue" }]), answer: "Loved" }
        : { ...venus([{ position: 1, text: "hated clue" }]), answer: "Hated" },
    );

    const { rows } = await buildReview("worst");

    expect(rows.map((r) => [r.answer, r.clues[0]])).toEqual([
      ["Hated", "hated clue"],
      ["Loved", "loved clue"],
    ]);
  });
});
