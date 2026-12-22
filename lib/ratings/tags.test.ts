import { describe, expect, it } from "vitest";
import { TAG_INFO, parseTags, tagsForRating, tagsToOffer, toggleClue, toggleTag } from "./tags";

const FULL_ROUND = { cluesSeen: 4, wrongGuesses: 2 };

describe("tagsToOffer", () => {
  it("offers problems for bad and okay, and praise for good", () => {
    const kinds = (rating: "bad" | "okay" | "good") =>
      new Set(tagsToOffer(rating, FULL_ROUND).map((t) => TAG_INFO[t].kind));

    expect(kinds("bad")).toEqual(new Set(["problem"]));
    expect(kinds("okay")).toEqual(new Set(["problem"]));
    expect(kinds("good")).toEqual(new Set(["praise"]));
  });

  it("offers 'Clues too similar' only to someone who saw two or more", () => {
    expect(tagsToOffer("bad", { cluesSeen: 1, wrongGuesses: 0 })).not.toContain("similar-clues");
    expect(tagsToOffer("bad", { cluesSeen: 2, wrongGuesses: 0 })).toContain("similar-clues");
  });

  it("offers 'My answer should count' only after a wrong guess", () => {
    expect(tagsToOffer("bad", { cluesSeen: 4, wrongGuesses: 0 })).not.toContain("answer-rejected");
    expect(tagsToOffer("bad", { cluesSeen: 4, wrongGuesses: 1 })).toContain("answer-rejected");
  });
});

describe("toggleTag", () => {
  it("adds options side by side and removes them again", () => {
    const both = toggleTag(toggleTag({}, "too-easy", 4), "wrong-fact", 4);
    expect(both).toEqual({ "too-easy": [], "wrong-fact": [] });
    expect(toggleTag(both, "too-easy", 4)).toEqual({ "wrong-fact": [] });
  });

  it("swaps 'Too easy' for 'Too hard', since both can't be true", () => {
    const easy = toggleTag({ "wrong-fact": [2] }, "too-easy", 4);
    expect(toggleTag(easy, "too-hard", 4)).toEqual({ "wrong-fact": [2], "too-hard": [] });
  });

  it("fills in the clue when the player only saw one", () => {
    expect(toggleTag({}, "too-easy", 1)).toEqual({ "too-easy": [1] });
    // Not about a clue, so there is nothing to fill in.
    expect(toggleTag({}, "obscure-answer", 1)).toEqual({ "obscure-answer": [] });
  });
});

describe("toggleClue", () => {
  it("collects several clues in order and lets one be taken back", () => {
    const two = toggleClue(toggleClue({ "similar-clues": [] }, "similar-clues", 3), "similar-clues", 1);
    expect(two).toEqual({ "similar-clues": [1, 3] });
    expect(toggleClue(two, "similar-clues", 3)).toEqual({ "similar-clues": [1] });
  });

  it("does nothing for an option that isn't picked", () => {
    expect(toggleClue({}, "too-easy", 1)).toEqual({});
  });
});

describe("tagsForRating", () => {
  it("keeps problems between bad and okay, and drops them for good", () => {
    expect(tagsForRating({ "too-easy": [1] }, "okay")).toEqual({ "too-easy": [1] });
    expect(tagsForRating({ "too-easy": [1] }, "good")).toEqual({});
  });
});

describe("parseTags", () => {
  it("keeps valid tags and drops everything else", () => {
    expect(
      parseTags({
        "too-easy": [2, 1, 2, 0, -1, 99, 1.5, "3", null],
        "obscure-answer": [1], // not about a clue
        "wrong-fact": "nonsense",
        "drop-table": [1],
        constructor: [1],
      }),
    ).toEqual({ "too-easy": [1, 2], "obscure-answer": [], "wrong-fact": [] });
  });

  it("treats anything that isn't an object as no tags", () => {
    for (const raw of [undefined, null, "too-easy", 3, ["too-easy"]]) {
      expect(parseTags(raw)).toEqual({});
    }
  });
});
