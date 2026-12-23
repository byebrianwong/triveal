// @vitest-environment jsdom

/**
 * Keyboard play through a round: the answer box is ready to type into the
 * moment a question opens and again after every new clue, and Enter moves on
 * from a result. Touchscreens keep the old behaviour, because
 * focusing the field there would pop the on-screen keyboard over the clues.
 *
 * Also covers which clues show once the round is over.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { PuzzleDto } from "@/app/actions";
import { initialRoundState } from "@/lib/game/roundState";
import { Game, type GameConfig } from "./Game";
import { ENTER_ARM_DELAY_MS } from "./keyboard";
import { ResultActions } from "./ResultActions";

// The real module is a "use server" file that reaches for the question bank.
vi.mock("@/app/actions", () => ({
  checkGuess: vi.fn(),
  revealAnswer: vi.fn(),
  fetchAnswerInfo: vi.fn(),
  rateQuestion: vi.fn(),
  commentOnRating: vi.fn(),
}));

import { checkGuess, fetchAnswerInfo, revealAnswer } from "@/app/actions";

const PUZZLE: PuzzleDto = {
  questionId: "salt",
  category: "Food",
  difficulty: "medium",
  clueCount: 4,
  clues: ["Clue one", "Clue two", "Clue three", "Clue four"],
};

const CONFIG: GameConfig = {
  mode: "practice",
  who: "goose",
  issue: "Practice",
  otherMode: { label: "Today’s comic", onClick: () => {} },
  links: [],
  resultActions: () => null,
};

function stubPointer(kind: "fine" | "coarse") {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query === `(pointer: ${kind})`,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })),
  );
}

const answerBox = () => screen.getByRole("textbox", { name: "Your answer" });

beforeEach(() => {
  vi.mocked(checkGuess).mockReset();
  vi.mocked(revealAnswer).mockResolvedValue({ answer: "Salt" });
  vi.mocked(fetchAnswerInfo).mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Game keyboard play", () => {
  it("opens with the caret in the answer box", () => {
    stubPointer("fine");
    render(<Game puzzle={PUZZLE} config={CONFIG} />);
    expect(document.activeElement).toBe(answerBox());
  });

  it("puts the caret back after skipping to the next clue", () => {
    stubPointer("fine");
    render(<Game puzzle={PUZZLE} config={CONFIG} />);

    const skip = screen.getByRole("button", { name: /Next clue/ });
    skip.focus();
    fireEvent.click(skip);

    expect(screen.getByText("Clue two")).toBeTruthy();
    expect(document.activeElement).toBe(answerBox());
  });

  it("puts the caret back after a wrong guess sent with the button", async () => {
    stubPointer("fine");
    vi.mocked(checkGuess).mockResolvedValue({ correct: false, kind: "none", close: false });
    render(<Game puzzle={PUZZLE} config={CONFIG} />);

    fireEvent.change(answerBox(), { target: { value: "Pepper" } });
    const button = screen.getByRole("button", { name: "Guess" });
    button.focus();
    await act(async () => {
      fireEvent.click(button);
    });

    expect(screen.getByText("Clue two")).toBeTruthy();
    expect(document.activeElement).toBe(answerBox());
  });

  it("lets the clue take keyboard focus without keeping it on a new clue", () => {
    stubPointer("fine");
    render(<Game puzzle={PUZZLE} config={CONFIG} />);

    // Focusable so a keyboard player can scroll it; the answer box keeps the caret.
    const clues = screen.getByRole("region", { name: "Clues" });
    expect(clues.tabIndex).toBe(0);
    expect(document.activeElement).toBe(answerBox());

    clues.focus();
    fireEvent.click(screen.getByRole("button", { name: /Next clue/ }));

    expect(screen.getByText("Clue two")).toBeTruthy();
    expect(document.activeElement).toBe(answerBox());
  });

  it("does not grab focus on a touchscreen", () => {
    stubPointer("coarse");
    render(<Game puzzle={PUZZLE} config={CONFIG} />);
    expect(document.activeElement).toBe(document.body);
  });

  it("does not look for an answer box on a finished round", async () => {
    stubPointer("fine");
    const restoredRound = { ...initialRoundState(), status: "lost" as const };
    await act(async () => {
      render(<Game puzzle={PUZZLE} config={{ ...CONFIG, restoredRound }} />);
    });
    expect(screen.getByRole("heading", { name: "Salt." })).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Your answer" })).toBeNull();
  });
});

describe("Game clues after the round", () => {
  it("shows the clues the player didn't get to after a correct answer", async () => {
    stubPointer("fine");
    vi.mocked(checkGuess).mockResolvedValue({ correct: true, kind: "exact", close: false });
    render(<Game puzzle={PUZZLE} config={CONFIG} />);
    expect(screen.queryByText("Clue two")).toBeNull();

    fireEvent.change(answerBox(), { target: { value: "Salt" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /^Guess/ }));
    });

    expect(screen.getByRole("heading", { name: /Salt/ })).toBeTruthy();
    for (const clue of PUZZLE.clues) expect(screen.getByText(clue)).toBeTruthy();
  });

  it("keeps them hidden when the player gives up", async () => {
    stubPointer("fine");
    render(<Game puzzle={PUZZLE} config={CONFIG} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Give up" }));
    });

    expect(screen.getByRole("heading", { name: /Salt/ })).toBeTruthy();
    expect(screen.getByText("Clue one")).toBeTruthy();
    expect(screen.queryByText("Clue two")).toBeNull();
  });
});

describe("Enter on a result", () => {
  function showButtons(enter: "main" | "other") {
    vi.useFakeTimers();
    const main = vi.fn();
    const other = vi.fn();
    render(
      <ResultActions
        main={{ label: "Main", onClick: main }}
        other={{ label: "Other", onClick: other }}
        enter={enter}
      />,
    );
    return { main, other };
  }

  it("goes to the next question", () => {
    const { main } = showButtons("main");

    // Straight away it is ignored: that is the guess's own Enter, pressed twice.
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(main).not.toHaveBeenCalled();

    vi.advanceTimersByTime(ENTER_ARM_DELAY_MS);
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(main).toHaveBeenCalledTimes(1);
  });

  it("goes to practice from the daily, not to the share screen", () => {
    const { main, other } = showButtons("other");

    vi.advanceTimersByTime(ENTER_ARM_DELAY_MS);
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(other).toHaveBeenCalledTimes(1);
    expect(main).not.toHaveBeenCalled();
  });
});
