import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, mocked, within } from "storybook/test";
import { rateQuestion } from "@/app/actions";
import type { RoundState } from "@/lib/game/roundState";
import { RateQuestion, STORE_KEY } from "./RateQuestion";

/** Solved on clue 3 after one wrong guess, so every option applies. */
const ROUND: RoundState = {
  status: "won",
  clueIndex: 2,
  solvedClueIndex: 2,
  wrongGuesses: [{ clueIndex: 1, guess: "Comet" }],
  score: 5,
};

/** Under a finished round: was it fun, how hard was it, quick options, and an optional note. */
const meta = {
  title: "Components/Rate question",
  component: RateQuestion,
  args: { who: "pig", questionId: "asteroid", mode: "daily", round: ROUND },
  decorators: [
    (Story) => (
      <div className="mx-auto w-full max-w-md">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RateQuestion>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * A scripted click leaves the button focused with its keyboard focus ring,
 * which a real mouse click doesn't show. Clear it so the snapshot matches
 * what a player sees, and is the same on every run.
 */
function dropFocus() {
  (document.activeElement as HTMLElement | null)?.blur();
}

export const NotRatedYet: Story = {};

/** One tap sends the rating. The difficulty question and quick options appear. */
export const Rated: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Fun" }));
    await canvas.findByText("The pig has been told.");
    await canvas.findByRole("button", { name: "Add a note" });
    dropFocus();
  },
};

/** Easy, but fun: the two answers are independent. */
export const EasyButFun: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Fun" }));
    await canvas.findByRole("button", { name: "Add a note" });
    await userEvent.click(canvas.getByRole("button", { name: "Easy" }));
    await expect(canvas.getByRole("button", { name: "Easy" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    dropFocus();
  },
};

/** Several options picked. Each one about a clue asks which clue. */
export const OptionsPicked: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Not fun" }));
    await canvas.findByRole("button", { name: "Add a note" });
    await userEvent.click(canvas.getByRole("button", { name: "Medium" }));
    await userEvent.click(canvas.getByRole("button", { name: "Boring clue" }));
    await userEvent.click(canvas.getByRole("button", { name: "Clue 1" }));
    await userEvent.click(canvas.getByRole("button", { name: "Clues too similar" }));
    const similar = within(canvas.getByRole("group", { name: "Which clues were too similar?" }));
    await userEvent.click(similar.getByRole("button", { name: "Clue 2" }));
    await userEvent.click(similar.getByRole("button", { name: "Clue 3" }));
    await expect(similar.getByRole("button", { name: "Clue 3" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    dropFocus();
  },
};

/** Solved on clue 1: no question about which clue, since only one was seen. */
export const SawOneClue: Story = {
  args: {
    round: { status: "won", clueIndex: 0, solvedClueIndex: 0, wrongGuesses: [], score: 10 },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "It was okay" }));
    await canvas.findByRole("button", { name: "Add a note" });
    await userEvent.click(canvas.getByRole("button", { name: "Boring clue" }));
    await expect(canvas.queryByText("Which clue was boring?")).toBeNull();
    dropFocus();
  },
};

export const WritingANote: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Not fun" }));
    await userEvent.click(await canvas.findByRole("button", { name: "Add a note" }));
    await userEvent.type(canvas.getByRole("textbox"), "Clue 3 gives it away.");
    await expect(canvas.getByRole("button", { name: "Send" })).toBeEnabled();
  },
};

/** Coming back to a question already rated, with a note. */
export const AlreadyRatedWithNote: Story = {
  beforeEach() {
    localStorage.setItem(
      STORE_KEY,
      JSON.stringify({
        asteroid: {
          ratingId: "rating-1",
          rating: "okay",
          tags: { medium: [], "dull-clue": [2] },
          noted: true,
        },
      }),
    );
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Note saved")).toBeVisible();
  },
};

/** The rating could not be stored: small print, and no note link. */
export const CouldNotSave: Story = {
  beforeEach() {
    mocked(rateQuestion).mockResolvedValue({ ratingId: null });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "It was okay" }));
    await canvas.findByText(/Couldn’t save that/);
    dropFocus();
  },
};
