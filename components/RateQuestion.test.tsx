// @vitest-environment jsdom

/**
 * The rating control after a finished round. Two things matter most. Nothing
 * is asked twice: changing your mind revises the rating you sent, and a
 * question you already rated comes back showing your verdict. And no tap is
 * lost: options save as they are picked, however fast.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { initialRoundState, type RoundState } from "@/lib/game/roundState";
import { RateQuestion } from "./RateQuestion";

// The real module is a "use server" file that reaches for the question bank.
vi.mock("@/app/actions", () => ({
  rateQuestion: vi.fn(),
  commentOnRating: vi.fn(),
}));

import { commentOnRating, rateQuestion } from "@/app/actions";

const rate = vi.mocked(rateQuestion);
const comment = vi.mocked(commentOnRating);

const face = (label: string) => screen.getByRole("button", { name: label });

async function click(label: string) {
  await act(async () => {
    fireEvent.click(face(label));
  });
}

/** A round solved on the given 1-based clue. */
const solvedOn = (clue: number): RoundState => ({
  ...initialRoundState(),
  status: "won",
  clueIndex: clue - 1,
  solvedClueIndex: clue - 1,
});

const pressed = (label: string) => face(label).getAttribute("aria-pressed") === "true";

function show(props: Partial<React.ComponentProps<typeof RateQuestion>> = {}) {
  return render(
    <RateQuestion who="pig" questionId="salt" mode="daily" round={solvedOn(3)} {...props} />,
  );
}

beforeEach(() => {
  localStorage.clear();
  rate.mockReset();
  comment.mockReset();
  rate.mockResolvedValue({ ratingId: "rating-1" });
  comment.mockResolvedValue(true);
});

afterEach(cleanup);

describe("RateQuestion", () => {
  it("sends the rating with the round's context on the first tap", async () => {
    show({
      round: {
        ...initialRoundState(),
        status: "lost",
        clueIndex: 3,
        wrongGuesses: [{ clueIndex: 0, guess: "pepper" }],
      },
    });
    await click("Fun");

    expect(rate).toHaveBeenCalledTimes(1);
    expect(rate).toHaveBeenCalledWith({
      questionId: "salt",
      rating: "good",
      mode: "daily",
      solved: false,
      tags: {},
      solvedClue: null,
      wrongGuesses: ["pepper"],
    });
    expect(face("Fun").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("The pig has been told.")).toBeTruthy();
  });

  it("revises the rating already sent instead of adding a second one", async () => {
    show();
    await click("Not fun");
    await click("Fun");

    expect(rate).toHaveBeenCalledTimes(2);
    expect(rate.mock.calls[1][0]).toMatchObject({ rating: "good", ratingId: "rating-1" });
    expect(face("Not fun").getAttribute("aria-pressed")).toBe("false");
  });

  it("ignores a tap on the face already chosen", async () => {
    show();
    await click("It was okay");
    await click("It was okay");

    expect(rate).toHaveBeenCalledTimes(1);
  });

  it("keeps the note out of the way until it is asked for", async () => {
    show();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Add a note" })).toBeNull();

    await click("Not fun");
    expect(screen.queryByRole("textbox")).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add a note" }));
    });
    expect(screen.getByRole("textbox")).toBeTruthy();
  });

  it("attaches a note to the rating already sent", async () => {
    show();
    await click("Not fun");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add a note" }));
    });
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "  clue 3 gives it away  " } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Send" }));
    });

    expect(comment).toHaveBeenCalledWith("rating-1", "clue 3 gives it away");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("Note saved")).toBeTruthy();
  });

  it("shows your earlier verdict when a rated question comes back", async () => {
    show();
    await click("Fun");
    cleanup();

    show();
    await waitFor(() => expect(face("Fun").getAttribute("aria-pressed")).toBe("true"));
    expect(rate).toHaveBeenCalledTimes(1); // re-rendering is not a re-rating
  });

  it("does not confuse one question's rating for another's", async () => {
    show();
    await click("Not fun");
    cleanup();

    show({ questionId: "octopus" });
    await act(async () => {});
    expect(face("Not fun").getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByText("How hard was it?")).toBeNull();
  });

  it("says so when the rating could not be stored", async () => {
    rate.mockResolvedValue({ ratingId: null });
    show();
    await click("Not fun");

    expect(screen.getByText(/Couldn’t save that/)).toBeTruthy();
    // No note prompt — there is no stored rating to attach one to.
    expect(screen.queryByRole("button", { name: "Add a note" })).toBeNull();
  });

  it("asks only whether it was fun until a face is picked", async () => {
    show();
    expect(screen.getByText("Was it fun?")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Easy" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Boring clue" })).toBeNull();

    await click("Not fun");
    expect(screen.getByRole("button", { name: "Boring clue" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Great clue" })).toBeNull();
  });

  it("asks how hard it was after any face", async () => {
    show();
    for (const label of ["Not fun", "It was okay", "Fun"]) {
      await click(label);
      const answers = within(screen.getByRole("group", { name: "How hard was it?" }));
      expect(answers.getAllByRole("button").map((b) => b.textContent)).toEqual([
        "Easy",
        "Medium",
        "Hard",
      ]);
    }
  });

  it("saves one difficulty, replacing the last one picked", async () => {
    show();
    await click("Fun");
    await click("Easy");
    expect(rate.mock.lastCall![0]).toMatchObject({ rating: "good", tags: { easy: [] } });

    await click("Hard");
    expect(pressed("Easy")).toBe(false);
    expect(rate.mock.lastCall![0].tags).toEqual({ hard: [] });
  });

  it("saves several options on the one rating, as they are picked", async () => {
    show();
    await click("Not fun");
    await click("Easy");
    await click("Wrong fact");

    expect(pressed("Easy")).toBe(true);
    expect(pressed("Wrong fact")).toBe(true);
    expect(rate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        rating: "bad",
        tags: { easy: [], "wrong-fact": [] },
        solvedClue: 3,
        ratingId: "rating-1",
      }),
    );
  });

  it("asks which clue, offering only the ones the player saw", async () => {
    show({ round: solvedOn(2) });
    await click("It was okay");
    expect(screen.queryByText("Which clue was boring?")).toBeNull();

    await click("Boring clue");
    expect(screen.getByText("Which clue was boring?")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Clue 3" })).toBeNull();

    await click("Clue 1");
    expect(rate.mock.lastCall![0].tags).toEqual({ "dull-clue": [1] });
  });

  it("does not ask which clue when only one was seen", async () => {
    show({ round: solvedOn(1) });
    await click("Not fun");
    await click("Boring clue");

    expect(screen.queryByText("Which clue was boring?")).toBeNull();
    expect(rate.mock.lastCall![0].tags).toEqual({ "dull-clue": [1] });
  });

  it("keeps quick taps made while the first save is still in flight", async () => {
    let finishFirst!: (r: { ratingId: string }) => void;
    rate.mockReturnValueOnce(new Promise((resolve) => (finishFirst = resolve)));
    show();
    await click("Not fun");
    await click("Easy");
    await click("Confusing wording");
    // Sending these now would create more ratings: there is no id to revise yet.
    expect(rate).toHaveBeenCalledTimes(1);

    await act(async () => finishFirst({ ratingId: "rating-1" }));

    expect(rate).toHaveBeenCalledTimes(2);
    expect(rate.mock.lastCall![0]).toMatchObject({
      ratingId: "rating-1",
      tags: { easy: [], confusing: [] },
    });
  });

  it("drops the complaints but keeps the difficulty when bad becomes good", async () => {
    show();
    await click("Not fun");
    await click("Easy");
    await click("Boring clue");
    await click("Fun");

    expect(rate.mock.lastCall![0]).toMatchObject({ rating: "good" });
    expect(rate.mock.lastCall![0].tags).toEqual({ easy: [] });
  });

  it("shows the options you picked when a rated question comes back", async () => {
    show();
    await click("Not fun");
    await click("Medium");
    await click("Boring clue");
    await click("Clue 2");
    cleanup();

    show();
    expect(pressed("Medium")).toBe(true);
    expect(pressed("Boring clue")).toBe(true);
    expect(pressed("Clue 2")).toBe(true);
  });

  it("shows a rating remembered before the options existed", async () => {
    localStorage.setItem(
      "triveal:ratings",
      JSON.stringify({ salt: { ratingId: "old", rating: "bad", noted: true } }),
    );
    show();
    expect(pressed("Not fun")).toBe(true);
    await click("Hard");

    expect(rate.mock.lastCall![0]).toMatchObject({ ratingId: "old", tags: { hard: [] } });
    expect(screen.getByText("Note saved")).toBeTruthy();
  });

  it("understands an option the browser remembers by its old name", async () => {
    localStorage.setItem(
      "triveal:ratings",
      JSON.stringify({ salt: { ratingId: "old", rating: "bad", tags: { "too-easy": [1] } } }),
    );
    show();
    expect(pressed("Easy")).toBe(true);
    await click("Fun");

    expect(rate.mock.lastCall![0].tags).toEqual({ easy: [] });
  });

  it("sends everything again on the next tap after a failed save", async () => {
    rate.mockRejectedValueOnce(new Error("offline"));
    show();
    await click("Not fun");
    expect(screen.getByText(/Couldn’t save that/)).toBeTruthy();

    await click("Easy");
    expect(screen.queryByText(/Couldn’t save that/)).toBeNull();
    expect(rate.mock.lastCall![0]).toMatchObject({ rating: "bad", tags: { easy: [] } });
  });
});
