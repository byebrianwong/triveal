import { describe, expect, it } from "vitest";
import {
  DIFFICULTY_TAGS,
  TAG_INFO,
  parseTags,
  tagsForRating,
  tagsToOffer,
  toggleClue,
  toggleTag,
} from "./tags";

const FULL_ROUND = { cluesSeen: 4, wrongGuesses: 2 };

describe("tagsToOffer", () => {
  it("offers problems for bad and okay", () => {
    for (const rating of ["bad", "okay"] as const) {
      const kinds = tagsToOffer(rating, FULL_ROUND).map((t) => TAG_INFO[t].kind);
      expect(new Set(kinds)).toEqual(new Set(["problem"]));
    }
  });

  it("offers praise first for good, then mistakes a player can spot in a fun question", () => {
    expect(tagsToOffer("good", FULL_ROUND)).toEqual([
      "great-clue",
      "learned-something",
      "fun-topic",
      "wrong-fact",
      "answer-rejected",
    ]);
  });

  it("leaves difficulty out, since it is asked as its own question", () => {
    for (const rating of ["bad", "okay", "good"] as const) {
      for (const tag of DIFFICULTY_TAGS) expect(tagsToOffer(rating, FULL_ROUND)).not.toContain(tag);
    }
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
    const both = toggleTag(toggleTag({}, "confusing", 4), "wrong-fact", 4);
    expect(both).toEqual({ confusing: [], "wrong-fact": [] });
    expect(toggleTag(both, "confusing", 4)).toEqual({ "wrong-fact": [] });
  });

  it("keeps one difficulty at a time, and lets it be taken back", () => {
    const easy = toggleTag({ "wrong-fact": [2] }, "easy", 4);
    const hard = toggleTag(easy, "hard", 4);
    expect(hard).toEqual({ "wrong-fact": [2], hard: [] });
    expect(toggleTag(hard, "hard", 4)).toEqual({ "wrong-fact": [2] });
  });

  it("fills in the clue when the player only saw one", () => {
    expect(toggleTag({}, "dull-clue", 1)).toEqual({ "dull-clue": [1] });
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
    expect(toggleClue({}, "dull-clue", 1)).toEqual({});
  });
});

describe("tagsForRating", () => {
  it("keeps problems between bad and okay, and drops them for good", () => {
    expect(tagsForRating({ "dull-clue": [1] }, "okay")).toEqual({ "dull-clue": [1] });
    expect(tagsForRating({ "dull-clue": [1] }, "good")).toEqual({});
  });

  it("keeps the difficulty and a wrong fact whatever the face", () => {
    const tags = { easy: [], "wrong-fact": [2] };
    for (const rating of ["bad", "okay", "good"] as const) {
      expect(tagsForRating(tags, rating)).toEqual(tags);
    }
  });
});

describe("parseTags", () => {
  it("keeps valid tags and drops everything else", () => {
    expect(
      parseTags({
        "dull-clue": [2, 1, 2, 0, -1, 99, 1.5, "3", null],
        "obscure-answer": [1], // not about a clue
        "wrong-fact": "nonsense",
        "drop-table": [1],
        constructor: [1],
      }),
    ).toEqual({ "dull-clue": [1, 2], "obscure-answer": [], "wrong-fact": [] });
  });

  it("reads the old names for the difficulty options", () => {
    expect(parseTags({ "too-easy": [1], "wrong-fact": [2] })).toEqual({ easy: [], "wrong-fact": [2] });
    expect(parseTags({ "right-difficulty": [] })).toEqual({ medium: [] });
    expect(parseTags({ "too-hard": [] })).toEqual({ hard: [] });
  });

  it("keeps only the first difficulty", () => {
    expect(parseTags({ hard: [], easy: [], "too-easy": [] })).toEqual({ hard: [] });
  });

  it("treats anything that isn't an object as no tags", () => {
    for (const raw of [undefined, null, "easy", 3, ["easy"]]) {
      expect(parseTags(raw)).toEqual({});
    }
  });
});
