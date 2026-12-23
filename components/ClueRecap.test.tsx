// @vitest-environment jsdom

/**
 * The clue history shown alongside the answer: every clue the player reached
 * and the wrong guess each one cost. The clues they never unlocked appear only
 * when asked for, which the game does after a solve.
 */

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { ClueRecap } from "./ClueRecap";

const CLUES = ["First clue", "Second clue", "Third clue", "Fourth clue", "Fifth clue"];
const UNSEEN_HEADING = "Clues you didn’t get to";

afterEach(cleanup);

describe("ClueRecap", () => {
  it("shows every clue the player reached", () => {
    render(<ClueRecap who="pig" clues={CLUES} lastClueIndex={2} wrongGuesses={[]} />);

    expect(screen.getByText("First clue")).toBeTruthy();
    expect(screen.getByText("Second clue")).toBeTruthy();
    expect(screen.getByText("Third clue")).toBeTruthy();
  });

  it("keeps the clues never unlocked out of the recap by default", () => {
    render(<ClueRecap who="pig" clues={CLUES} lastClueIndex={2} wrongGuesses={[]} />);

    expect(screen.queryByText("Fourth clue")).toBeNull();
    expect(screen.queryByText("Fifth clue")).toBeNull();
    expect(screen.getByText(/3 of 5/)).toBeTruthy();
    expect(screen.queryByText(UNSEEN_HEADING)).toBeNull();
  });

  it("lists the clues never unlocked, numbered in order, when asked to", () => {
    render(<ClueRecap who="pig" clues={CLUES} lastClueIndex={2} wrongGuesses={[]} showUnseen />);

    const unseen = within(screen.getByText(UNSEEN_HEADING).closest("section")!);
    expect(unseen.queryByText("Third clue")).toBeNull();
    const rows = unseen.getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual(["4Fourth clue", "5Fifth clue"]);
    expect((unseen.getByRole("list") as HTMLOListElement).start).toBe(4);
  });

  it("has no unseen section when the player reached every clue", () => {
    render(<ClueRecap who="pig" clues={CLUES} lastClueIndex={4} wrongGuesses={[]} showUnseen />);

    expect(screen.queryByText(UNSEEN_HEADING)).toBeNull();
  });

  it("drops the count once every clue was seen", () => {
    render(<ClueRecap who="pig" clues={CLUES} lastClueIndex={4} wrongGuesses={[]} />);

    expect(screen.getByText("Fifth clue")).toBeTruthy();
    expect(screen.queryByText(/of 5/)).toBeNull();
  });

  it("attaches each wrong guess to the clue it was made on", () => {
    render(
      <ClueRecap
        who="pig"
        clues={CLUES}
        lastClueIndex={2}
        wrongGuesses={[
          { clueIndex: 0, guess: "Thomas Jefferson" },
          { clueIndex: 1, guess: "John Adams" },
        ]}
      />,
    );

    expect(screen.getByText(/Thomas Jefferson/)).toBeTruthy();
    expect(screen.getByText(/John Adams/)).toBeTruthy();
  });

  it("renders nothing when there is no history to show", () => {
    const { container } = render(<ClueRecap who="pig" clues={[]} lastClueIndex={0} wrongGuesses={[]} />);

    expect(container.firstChild).toBeNull();
  });
});
