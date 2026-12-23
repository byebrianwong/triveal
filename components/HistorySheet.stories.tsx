import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import type { HistoryEntry } from "@/lib/game/history";
import { HISTORY_KEY, resetHistoryCache } from "./historyStore";
import { HistorySheet } from "./HistorySheet";

// Fixed times so the older session's date label never changes between runs.
const NOW = Date.now();
const YESTERDAY = new Date("2026-12-04T19:30:00").getTime();

const ENTRIES: HistoryEntry[] = [
  {
    questionId: "eiffel-tower",
    mode: "practice",
    playedAt: YESTERDAY,
    category: "Landmarks",
    answer: "Eiffel Tower",
    won: true,
    score: 10,
    solvedClueIndex: 0,
    clueCount: 4,
    cluesSeen: ["Built for a world's fair, it was meant to stand for only 20 years."],
    wrongGuesses: [],
  },
  {
    questionId: "guernica",
    mode: "daily",
    dailyNumber: 188,
    playedAt: NOW - 10 * 60 * 1000,
    category: "Art",
    answer: "Guernica",
    won: true,
    score: 7,
    solvedClueIndex: 1,
    clueCount: 4,
    host: "pig",
    cluesSeen: [
      "In 1974 an artist spray-painted 'KILL LIES ALL' across this painting.",
      "A tapestry copy hangs at the UN.",
    ],
    wrongGuesses: [{ clueIndex: 0, guess: "Mona Lisa" }],
  },
  {
    questionId: "octopus",
    mode: "practice",
    playedAt: NOW - 2 * 60 * 1000,
    category: "Animals",
    answer: "Octopus",
    won: false,
    score: 0,
    solvedClueIndex: null,
    clueCount: 4,
    host: "pig",
    cluesSeen: ["It has three hearts.", "Its blood is blue."],
    wrongGuesses: [{ clueIndex: 1, guess: "Squid" }],
  },
];

/** Back issues: totals, then each past round as a cover, grouped by session. */
const meta = {
  title: "Screens/History",
  component: HistorySheet,
  args: { onClose: fn() },
  parameters: { screen: true },
} satisfies Meta<typeof HistorySheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OneIssue: Story = {
  beforeEach() {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(ENTRIES));
    resetHistoryCache();
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("dialog", { name: "Back issues" })).toBeVisible();
    await expect(canvas.getByText("Guernica")).toBeVisible();
    await expect(canvas.getByText("Eiffel Tower")).toBeVisible();
    // Opening a cover shows the clues reached and the wrong guess.
    await userEvent.click(canvas.getByText("Guernica"));
    await expect(await canvas.findByText("Mona Lisa")).toBeVisible();
  },
};

/** The covers. The oldest round was saved before there were characters. */
export const Covers: Story = {
  beforeEach: OneIssue.beforeEach,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: /Eiffel Tower/ })).toBeVisible();
  },
};

export const Empty: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Nothing yet. Finish a question and it shows up here.")).toBeVisible();
  },
};
