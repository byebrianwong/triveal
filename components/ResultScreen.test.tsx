// @vitest-environment jsdom

/**
 * The answer's picture and summary on a finished round. What matters: the
 * summary shows with or without a picture, the picture's credit is shown
 * whole, and the previous answer's info never lingers while the next loads.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { AnswerInfo } from "@/lib/questions/answerInfo";
import { initialRoundState } from "@/lib/game/roundState";
import { ResultScreen } from "./ResultScreen";

// The real module is a "use server" file that reaches for the question bank.
vi.mock("@/app/actions", () => ({
  fetchAnswerInfo: vi.fn(),
  rateQuestion: vi.fn(),
  commentOnRating: vi.fn(),
}));

import { fetchAnswerInfo } from "@/app/actions";

const fetchInfo = vi.mocked(fetchAnswerInfo);

const CREDIT =
  'Screenshot from "Internet Archive" of the movie Dracula (1931) · Public domain · Wikimedia Commons';

const DRACULA: AnswerInfo = {
  pageUrl: "https://en.wikipedia.org/wiki/Dracula",
  summary: "Dracula is an 1897 Gothic horror novel by Irish author Bram Stoker.",
  image: {
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e0/Dracula.jpg/960px-Dracula.jpg",
    width: 640,
    height: 891,
    alt: "Picture of Dracula",
    credit: CREDIT,
    creditUrl: "https://commons.wikimedia.org/wiki/File:Dracula.jpg",
  },
};

const result = (questionId: string, won = true) => (
  <ResultScreen
    who="pig"
    round={{
      ...initialRoundState(),
      status: won ? "won" : "lost",
      solvedClueIndex: won ? 0 : null,
      score: won ? 10 : 0,
    }}
    answer="Dracula"
    questionId={questionId}
    mode="practice"
    clues={["Clue one"]}
    clueCount={4}
    actions={<button>Next question</button>}
  />
);

beforeEach(() => {
  localStorage.clear();
  fetchInfo.mockReset();
});

afterEach(cleanup);

describe("ResultScreen", () => {
  it("shows the picture, its full credit, the summary and a link to the article", async () => {
    fetchInfo.mockResolvedValue(DRACULA);
    render(result("dracula"));

    expect(await screen.findByText(DRACULA.summary!)).toBeTruthy();
    expect(screen.getByRole("img", { name: "Picture of Dracula" })).toBeTruthy();
    expect(screen.getByRole("link", { name: CREDIT }).getAttribute("href")).toBe(
      DRACULA.image!.creditUrl,
    );
    expect(
      screen.getByRole("link", { name: /Read more on Wikipedia/ }).getAttribute("href"),
    ).toBe(DRACULA.pageUrl);
    expect(screen.getByRole("link", { name: "CC BY-SA 4.0" })).toBeTruthy();
  });

  it("shows the picture after a loss too", async () => {
    fetchInfo.mockResolvedValue(DRACULA);
    render(result("dracula", false));

    expect(await screen.findByRole("img", { name: "Picture of Dracula" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Dracula." })).toBeTruthy();
  });

  it("shows the summary on its own when there is no free picture", async () => {
    fetchInfo.mockResolvedValue({ ...DRACULA, image: null });
    render(result("dracula"));

    expect(await screen.findByText(DRACULA.summary!)).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("drops the license note when there is no summary to credit", async () => {
    fetchInfo.mockResolvedValue({ ...DRACULA, summary: null });
    render(result("dracula"));

    await screen.findByRole("img", { name: "Picture of Dracula" });
    expect(screen.queryByRole("link", { name: "CC BY-SA 4.0" })).toBeNull();
  });

  it("still shows the answer when Wikipedia has nothing", async () => {
    fetchInfo.mockRejectedValue(new Error("offline"));
    render(result("dracula"));

    await vi.waitFor(() => expect(fetchInfo).toHaveBeenCalled());
    expect(screen.getByRole("heading", { name: /Dracula!/ })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Wikipedia/ })).toBeNull();
  });

  it("hides the previous answer's info while the next one loads", async () => {
    fetchInfo.mockResolvedValueOnce(DRACULA);
    const { rerender } = render(result("dracula"));
    await screen.findByText(DRACULA.summary!);

    fetchInfo.mockReturnValueOnce(new Promise(() => {}));
    rerender(result("octopus"));
    expect(screen.queryByText(DRACULA.summary!)).toBeNull();
  });
});
