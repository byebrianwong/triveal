import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, waitFor } from "storybook/test";
import { ANSWER_INFO, PRACTICE_PUZZLE } from "../.storybook/fixtures";
import { PracticeGame } from "./PracticeGame";
import { StageFrame } from "./StageFrame";

/** Endless play, after "Play more questions": a round, then the result with the running session score. */
const meta = {
  title: "Screens/Practice",
  component: PracticeGame,
  args: { onExit: fn(), onEnterParty: fn(), onOpenHistory: fn() },
  parameters: { screen: true },
  decorators: [
    (Story) => (
      <StageFrame>
        <Story />
      </StageFrame>
    ),
  ],
} satisfies Meta<typeof PracticeGame>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FirstClue: Story = {
  play: async ({ canvas }) => {
    await canvas.findByText(PRACTICE_PUZZLE.clues[0]);
    await expect(canvas.getByRole("button", { name: "Today’s comic" })).toBeVisible();
    // The answer box takes focus just after the clue appears; wait for it so
    // every snapshot shows the same focus ring.
    const box = canvas.getByRole("textbox", { name: "Your answer" });
    await waitFor(() => expect(box).toHaveFocus());
  },
};

/** Solved on the first clue: 10 points banked for the session. */
export const Solved: Story = {
  play: async ({ canvas, userEvent }) => {
    const box = await canvas.findByRole("textbox", { name: "Your answer" });
    await userEvent.type(box, "Octopus{Enter}");
    await canvas.findByRole("heading", { name: /Octopus!/ });
    await canvas.findByRole("img", { name: ANSWER_INFO.octopus.image.alt });
    await expect(canvas.getByText("10 points, 1 of 1 solved")).toBeVisible();
  },
};

export const GaveUp: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Give up" }));
    await canvas.findByRole("heading", { name: "Octopus." });
    await canvas.findByRole("img", { name: ANSWER_INFO.octopus.image.alt });
  },
};
