// @vitest-environment jsdom

/**
 * The comic strip of clues on a phone, where one panel shows at a time. A
 * player can go back to reread a clue, a wrong guess is shown to them, and a
 * clue that isn't open yet never reaches the page.
 */

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ClueStrip, type ClueStripProps } from "./ClueStrip";

const PROPS: ClueStripProps = {
  who: "goose",
  turn: 0,
  clues: ["Clue one", "Clue two", "Clue three", "Clue four"],
  clueCount: 4,
  clueIndex: 1,
  wrongGuesses: [],
  penalty: 0,
  reaction: null,
  animate: false,
};

const thumb = (name: string | RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;

afterEach(cleanup);

describe("ClueStrip on a phone", () => {
  it("shows the newest clue, and keeps the unopened ones off the page", () => {
    const { container } = render(<ClueStrip {...PROPS} />);

    expect(screen.getByText("Clue two")).toBeTruthy();
    expect(container.innerHTML).not.toContain("Clue three");
    expect(thumb("Panel 3, not drawn yet, worth 6").disabled).toBe(true);
  });

  it("goes back to an earlier clue, then to the new one when it opens", () => {
    const { rerender } = render(<ClueStrip {...PROPS} />);

    fireEvent.click(thumb("Read panel 1"));
    expect(screen.getByText("Clue one")).toBeTruthy();
    expect(screen.queryByText("Clue two")).toBeNull();

    rerender(<ClueStrip {...PROPS} clueIndex={2} />);
    expect(screen.getByText("Clue three")).toBeTruthy();
  });

  it("holds up the wrong guess, but not on a panel being reread", () => {
    render(
      <ClueStrip
        {...PROPS}
        wrongGuesses={[{ clueIndex: 0, guess: "Swan" }]}
        penalty={1}
        reaction={{ guess: "Swan", near: false }}
      />,
    );
    expect(screen.getByText("Swan")).toBeTruthy();
    // 8 for clue two, less one for the wrong guess.
    expect(screen.getByText("7")).toBeTruthy();

    fireEvent.click(thumb("Read panel 1, wrong guess"));
    expect(screen.queryByText("Swan")).toBeNull();
  });

  it("greets on the first clue only", () => {
    const greeting = "The goose is filling in for the pig.";
    const { rerender } = render(<ClueStrip {...PROPS} clueIndex={0} greeting={greeting} />);
    expect(screen.getByText(greeting)).toBeTruthy();

    rerender(<ClueStrip {...PROPS} clueIndex={1} greeting={greeting} />);
    expect(screen.queryByText(greeting)).toBeNull();
  });
});
