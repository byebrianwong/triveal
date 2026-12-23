import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ANSWER_INFO } from "../.storybook/fixtures";
import { AnswerNotes } from "./AnswerNotes";

/** The summary under a revealed answer, with the picture's credit line. */
const meta = {
  title: "Components/Answer notes",
  component: AnswerNotes,
  args: { info: ANSWER_INFO.asteroid },
  decorators: [
    (Story) => (
      <div className="mx-auto w-full max-w-md">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AnswerNotes>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Commons authors can run long; the credit wraps rather than being cut off. */
export const LongCredit: Story = {
  args: {
    info: {
      ...ANSWER_INFO.asteroid,
      image: {
        ...ANSWER_INFO.asteroid.image,
        credit:
          'Screenshot from "Internet Archive" of the movie Dracula (1931), cropped and retouched · Public domain · Wikimedia Commons',
      },
    },
  },
};

/** The article's lead image is non-free art, so there is no picture to credit. */
export const SummaryOnly: Story = {
  args: { info: { ...ANSWER_INFO.asteroid, image: null } },
};
