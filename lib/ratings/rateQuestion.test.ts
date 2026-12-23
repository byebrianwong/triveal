/**
 * The rateQuestion server action. It is a public endpoint, so what matters is
 * what reaches the store when the input can't be trusted.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./store", () => ({ saveRating: vi.fn(), updateRating: vi.fn() }));
vi.mock("@/lib/questions/source", () => ({
  getQuestionById: vi.fn(),
  getDailyQuestion: vi.fn(),
  getRandomQuestion: vi.fn(),
}));

import { rateQuestion, type RateQuestionInput } from "@/app/actions";
import { getQuestionById } from "@/lib/questions/source";
import { saveRating, updateRating } from "./store";

const save = vi.mocked(saveRating);
const update = vi.mocked(updateRating);

const input = (extra: object = {}) =>
  ({
    questionId: "salt",
    rating: "bad",
    mode: "daily",
    solved: true,
    tags: { easy: [], "dull-clue": [1] },
    solvedClue: 1,
    wrongGuesses: [],
    ...extra,
  }) as RateQuestionInput;

beforeEach(() => {
  save.mockReset().mockResolvedValue({ id: "r1" } as Awaited<ReturnType<typeof saveRating>>);
  update.mockReset().mockResolvedValue(true);
  vi.mocked(getQuestionById).mockReset().mockResolvedValue({ id: "salt" } as never);
});

describe("rateQuestion", () => {
  it("stores the options and how the round went", async () => {
    await rateQuestion(input({ solvedClue: 2, wrongGuesses: ["pepper"] }));

    expect(save).toHaveBeenCalledWith({
      questionId: "salt",
      rating: "bad",
      mode: "daily",
      solved: true,
      tags: { easy: [], "dull-clue": [1] },
      solvedClue: 2,
      wrongGuesses: ["pepper"],
    });
  });

  it("replaces the options when revising a rating", async () => {
    expect(await rateQuestion(input({ ratingId: "r1", tags: { hard: [] } }))).toEqual({
      ratingId: "r1",
    });

    expect(update).toHaveBeenCalledWith("r1", { rating: "bad", tags: { hard: [] } });
    expect(save).not.toHaveBeenCalled();
  });

  it("drops options that don't go with the face", async () => {
    await rateQuestion(input({ rating: "good", tags: { "dull-clue": [1], "fun-topic": [] } }));
    expect(save.mock.calls[0][0].tags).toEqual({ "fun-topic": [] });
  });

  it("stores 'easy' next to a good face, and accepts its old name from an open tab", async () => {
    await rateQuestion(input({ rating: "good", tags: { easy: [] } }));
    await rateQuestion(input({ rating: "bad", tags: { "too-easy": [1] } }));

    expect(save.mock.calls.map(([saved]) => saved.tags)).toEqual([{ easy: [] }, { easy: [] }]);
  });

  it("still records the face when the extra fields are missing or nonsense", async () => {
    await rateQuestion(
      input({ tags: undefined, solvedClue: undefined, wrongGuesses: undefined }),
    );
    await rateQuestion(input({ tags: "x", solvedClue: 5000, wrongGuesses: [1, " ", null] }));

    for (const [saved] of save.mock.calls) {
      expect(saved).toMatchObject({ solved: true, tags: {}, solvedClue: null, wrongGuesses: [] });
    }
  });

  it("limits how much guess text is stored", async () => {
    await rateQuestion(input({ wrongGuesses: Array.from({ length: 50 }, () => "x".repeat(500)) }));

    const { wrongGuesses } = save.mock.calls[0][0];
    expect(wrongGuesses).toHaveLength(10);
    expect(wrongGuesses[0]).toHaveLength(80);
  });
});
