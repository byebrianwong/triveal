import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { CAST_IDS, clueCaption, missCaption } from "@/lib/cast/cast";
import { ANSWER_INFO, DAILY_PUZZLE } from "../../.storybook/fixtures";
import { CLUE_BACKGROUNDS, CluePanel, MISS_BACKGROUND } from "./CluePanel";
import { ResultHero } from "./ResultHero";

/** Every character in every pose, so a changed drawing or line shows up here. */
const meta = {
  title: "Components/Cast",
  parameters: { screen: true },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const GRID = "stage grid gap-3 p-3";

/** The four clues, then a wrong guess. */
export const Clues: Story = {
  parameters: { chromatic: { modes: { phone: { disable: true } } } },
  render: () => (
    <div className={`${GRID} w-[1440px] grid-cols-5`}>
      {CAST_IDS.map((who) => [
        ...DAILY_PUZZLE.clues.map((clue, i) => (
          <CluePanel
            key={`${who}-${i}`}
            who={who}
            pose={(i + 1) as 1 | 2 | 3 | 4}
            clueNumber={i + 1}
            clue={clue}
            caption={clueCaption(who, i, 4, 0)}
            background={CLUE_BACKGROUNDS[i]}
            worth={[10, 8, 6, 4][i]}
            numbered
            className="h-[440px]"
          />
        )),
        <CluePanel
          key={`${who}-miss`}
          who={who}
          pose="miss"
          guess="Halley's Comet"
          clueNumber={2}
          clue={DAILY_PUZZLE.clues[1]}
          caption={missCaption(who, 0, 0, false)}
          background={MISS_BACKGROUND}
          worth={7}
          cost
          className="h-[440px]"
        />,
      ])}
    </div>
  ),
};

/** Solved with a picture, solved without one, and not solved. */
export const Results: Story = {
  parameters: { chromatic: { modes: { phone: { disable: true } } } },
  render: () => (
    <div className={`${GRID} w-[1140px] grid-cols-3`}>
      {CAST_IDS.map((who, i) =>
        [
          { solvedClueIndex: i % 4, info: ANSWER_INFO.asteroid },
          { solvedClueIndex: (i + 1) % 4, info: null },
          { solvedClueIndex: null, info: ANSWER_INFO.asteroid },
        ].map((round, j) => (
          <ResultHero
            key={`${who}-${j}`}
            who={who}
            answer="Asteroid"
            solvedClueIndex={round.solvedClueIndex}
            clueCount={4}
            score={round.solvedClueIndex === null ? 0 : [10, 8, 6, 4][round.solvedClueIndex]}
            info={round.info}
            animate={false}
            className="h-[520px]"
          />
        )),
      )}
    </div>
  ),
};
