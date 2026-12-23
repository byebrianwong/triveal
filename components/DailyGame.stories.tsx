import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, waitFor } from "storybook/test";
import { checkGuess, fetchAnswerInfo, fetchDailyPuzzle } from "@/app/actions";
import Home from "@/app/page";
import { localDateString } from "@/lib/game/daily";
import type { RoundState } from "@/lib/game/roundState";
import {
  ANSWER_INFO,
  DAILY_PUZZLE,
  ROUND_LAST_CLUE,
  ROUND_LOST,
  ROUND_WON,
  STATS,
} from "../.storybook/fixtures";
import { ROUND_KEY, STATS_KEY } from "./DailyGame";
import { HOST_KEY } from "./hostStore";

/**
 * The home page as a player sees it, through each stage of the daily. These
 * render the real page; only the server actions are stand-ins.
 */
const meta = {
  title: "Screens/Daily",
  component: Home,
  parameters: { screen: true },
} satisfies Meta<typeof Home>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Save a round (and stats) the way a returning player's browser has them. */
function seedToday(round: RoundState) {
  localStorage.setItem(ROUND_KEY(localDateString()), JSON.stringify(round));
  localStorage.setItem(STATS_KEY, JSON.stringify(STATS));
}

/** Waiting on the puzzle. */
export const Loading: Story = {
  beforeEach() {
    mocked(fetchDailyPuzzle).mockReturnValue(new Promise(() => {}));
  },
  play: async ({ canvas }) => {
    await canvas.findByText("Sharpening the pencils…");
  },
};

/** A new player's first look: clue 1, worth 10, caret in the answer box. */
export const FirstClue: Story = {
  play: async ({ canvas }) => {
    await canvas.findByText(DAILY_PUZZLE.clues[0]);
    const box = canvas.getByRole("textbox", { name: "Your answer" });
    await waitFor(() => expect(box).toHaveFocus());
  },
};

/** A decoy guess: it is crossed out, clue 2 opens, and a point is gone. */
export const AfterAWrongGuess: Story = {
  beforeEach() {
    mocked(checkGuess).mockResolvedValue({ correct: false, kind: "decoy", close: false });
  },
  play: async ({ canvas, userEvent }) => {
    const box = await canvas.findByRole("textbox", { name: "Your answer" });
    await userEvent.type(box, "Comet{Enter}");
    await canvas.findByText("Good guess. Wrong, but good.");
    await canvas.findByText(DAILY_PUZZLE.clues[1]);
    await expect(canvas.getByRole("button", { name: "Next clue, worth 5" })).toBeVisible();
  },
};

/** The giveaway clue after two misses. There is no next clue to buy. */
export const LastClue: Story = {
  beforeEach() {
    seedToday(ROUND_LAST_CLUE);
  },
  play: async ({ canvas }) => {
    await canvas.findByText(DAILY_PUZZLE.clues[3]);
    await expect(canvas.queryByRole("button", { name: /Next clue/ })).toBeNull();
  },
};

/** Solved on clue 2 after one miss, with a picture and a real streak. */
export const Solved: Story = {
  beforeEach() {
    seedToday(ROUND_WON);
  },
  play: async ({ canvas }) => {
    await canvas.findByRole("heading", { name: /Asteroid!/ });
    await canvas.findByRole("img", { name: ANSWER_INFO.asteroid.image.alt });
    await expect(canvas.getByText("Clues you saw")).toBeVisible();
    await expect(canvas.getByText("Clues you didn’t get to")).toBeVisible();
  },
};

/** Out of clues, and the answer has no freely licensed picture: summary only. */
export const OutOfClues: Story = {
  beforeEach() {
    seedToday(ROUND_LOST);
    mocked(fetchAnswerInfo).mockResolvedValue({ ...ANSWER_INFO.asteroid, image: null });
  },
  play: async ({ canvas }) => {
    await canvas.findByRole("heading", { name: "Asteroid." });
    await canvas.findByText(ANSWER_INFO.asteroid.summary);
  },
};

/** Back after two hours: a new character, who says who it is filling in for. */
export const SomeoneNew: Story = {
  beforeEach() {
    // Two hours away. The new character is random, so pin the draw.
    localStorage.setItem(
      HOST_KEY,
      JSON.stringify({ who: "snowman", at: Date.now() - 2 * 60 * 60 * 1000 }),
    );
    const random = Math.random;
    Math.random = () => 0.99;
    return () => {
      Math.random = random;
    };
  },
  play: async ({ canvas }) => {
    await canvas.findByText("The reindeer is filling in for the snowman.");
    const box = canvas.getByRole("textbox", { name: "Your answer" });
    await waitFor(() => expect(box).toHaveFocus());
  },
};

/** The picture of a finished daily, ready to send. */
export const Sharing: Story = {
  beforeEach() {
    seedToday(ROUND_WON);
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /Share your comic/ }));
    // The browser draws the picture itself, which can take over a second.
    const picture = await canvas.findByRole(
      "img",
      { name: /as four comic panels, solved on clue 2/ },
      { timeout: 10_000 },
    );
    await waitFor(() => expect((picture as HTMLImageElement).naturalWidth).toBe(1200));
  },
};
