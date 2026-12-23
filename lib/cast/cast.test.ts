import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SESSION_GAP_MS } from "@/lib/game/history";
import { MAX_PLAYERS } from "@/lib/game/party";
import {
  CAST,
  CAST_IDS,
  NEAR_MISS,
  POSES,
  clueCaption,
  cluePose,
  drawing,
  missCaption,
  resultLines,
} from "./cast";
import { layoutPanel, letterGuess, type SpeakingPose } from "./poses";
import { continueVisit, partyFaces, partyHost, pickHost, type HostVisit } from "./session";

const PUBLIC = path.resolve(__dirname, "../../public");
const NOON = new Date("2026-12-23T12:00:00").getTime();

describe("drawings", () => {
  it("has a file for every character and pose", () => {
    for (const who of CAST_IDS) {
      for (const pose of POSES) {
        expect(existsSync(path.join(PUBLIC, drawing(who, pose))), `${who} ${pose}`).toBe(true);
      }
    }
  });

  it("has no drawing nothing uses", () => {
    const used = new Set([
      ...CAST_IDS.flatMap((who) => POSES.map((pose) => path.basename(drawing(who, pose)))),
      ...partyFaces("goose").map((f) => path.basename(f)),
      "rays.svg",
    ]);
    const extra = readdirSync(path.join(PUBLIC, "cast")).filter(
      (f) => !used.has(f) && !/^dots-\w+\.svg$/.test(f),
    );
    expect(extra).toEqual([]);
  });
});

describe("lines", () => {
  it("has the right number of lines for every character", () => {
    for (const who of CAST_IDS) {
      expect(CAST[who].clue.map((l) => l.length), who).toEqual([3, 3, 3, 3]);
      expect(CAST[who].miss, who).toHaveLength(3);
      expect(CAST[who].win, who).toHaveLength(4);
    }
  });

  it("gives the last clue the last pose however many clues there are", () => {
    expect([0, 1, 2, 3].map((i) => cluePose(i, 4))).toEqual([0, 1, 2, 3]);
    expect([0, 1, 2, 3, 4].map((i) => cluePose(i, 5))).toEqual([0, 1, 2, 2, 3]);
  });

  it("changes the caption from one question to the next", () => {
    const lines = [0, 1, 2].map((turn) => clueCaption("pig", 0, 4, turn));
    expect(new Set(lines).size).toBe(3);
    expect(clueCaption("pig", 0, 4, 3)).toBe(lines[0]);
  });

  it("is kinder about a wrong guess we expected", () => {
    expect(missCaption("pig", 0, 0, true)).toBe(NEAR_MISS);
    expect(missCaption("pig", 0, 0, false)).toBe(CAST.pig.miss[0]);
    expect(missCaption("pig", 1, 0, false)).toBe(CAST.pig.miss[1]);
  });

  it("cheers a solve, except on the last clue", () => {
    expect(resultLines("goose", "Venus", 1, 4)).toEqual({
      cheer: "HONK!",
      title: "Venus!",
      line: CAST.goose.win[1],
    });
    expect(resultLines("goose", "Venus", 3, 4)).toMatchObject({ cheer: "Finally.", title: "Venus." });
    expect(resultLines("goose", "Venus", null, 4)).toEqual({
      cheer: "",
      title: "Venus.",
      line: CAST.goose.lost,
    });
  });

  it("does not double the punctuation of an answer that has its own", () => {
    expect(resultLines("goose", "Jeopardy!", 0, 4).title).toBe("Jeopardy!");
    expect(resultLines("goose", "Washington, D.C.", null, 4).title).toBe("Washington, D.C.");
  });
});

describe("panel layout", () => {
  const poses: SpeakingPose[] = [1, 2, 3, 4, "miss"];

  it("never puts the balloon off the top of the panel", () => {
    for (const who of CAST_IDS) {
      for (const pose of poses) {
        for (const width of [272, 342, 420]) {
          for (const height of [240, 330, 430, 620]) {
            for (const balloon of [80, 150, 230]) {
              const { scale, hang } = layoutPanel(who, pose, { width, height, balloon }, 44);
              if (scale > 0) {
                expect(hang + balloon + 10, `${who} ${pose} ${width}x${height}/${balloon}`)
                  .toBeLessThanOrEqual(height + 1);
              }
            }
          }
        }
      }
    }
  });

  it("drops the drawing when the clue needs the whole panel", () => {
    expect(layoutPanel("goose", 1, { width: 342, height: 180, balloon: 150 }, 0).scale).toBe(0);
  });

  it("keeps the tail inside the balloon's straight edge", () => {
    for (const who of CAST_IDS) {
      for (const pose of poses) {
        const { tail } = layoutPanel(who, pose, { width: 342, height: 430, balloon: 120 }, 44);
        const root = Number(/^M(-?[\d.]+)/.exec(tail)![1]) + 15;
        expect(root).toBeGreaterThanOrEqual(44);
        expect(root).toBeLessThanOrEqual(342 - 78);
      }
    }
  });
});

describe("lettering a guess", () => {
  it("shrinks to fit the longest word", () => {
    expect(letterGuess("goose", "Mars").size).toBe(32);
    expect(letterGuess("pig", "Czechoslovakia").size).toBeLessThan(20);
  });

  it("cuts a very long guess short", () => {
    const { text } = letterGuess("goose", "the one with the very long name that nobody can remember");
    expect(text.length).toBeLessThanOrEqual(37);
    expect(text.endsWith("…")).toBe(true);
  });
});

describe("who hosts", () => {
  const visit = (over: Partial<HostVisit> = {}): HostVisit => ({ who: "pig", at: NOON, ...over });

  it("can pick anyone for a first visit", () => {
    const picks = Array.from({ length: 7 }, (_, i) => continueVisit(null, NOON, () => i / 7).who);
    expect(new Set(picks).size).toBe(7);
    expect(continueVisit(null, NOON).fillingInFor).toBeUndefined();
  });

  it("keeps the same character while you keep playing", () => {
    let v = visit();
    // Three hours of play, a question every 50 minutes.
    for (let i = 1; i <= 4; i++) v = continueVisit(v, NOON + i * 50 * 60 * 1000);
    expect(v.who).toBe("pig");
  });

  it("brings somebody else after an hour away", () => {
    for (let i = 0; i < 100; i++) {
      const next = continueVisit(visit(), NOON + SESSION_GAP_MS, () => i / 100);
      expect(next.who).not.toBe("pig");
      expect(next.fillingInFor).toBe("pig");
    }
  });

  it("stays put just short of an hour", () => {
    expect(continueVisit(visit(), NOON + SESSION_GAP_MS - 1).who).toBe("pig");
  });

  it("survives a random number of exactly 1", () => {
    expect(CAST_IDS).toContain(pickHost("goose", () => 1));
  });
});

describe("party", () => {
  it("gives every player in a full room a different face", () => {
    for (const host of CAST_IDS) {
      const faces = partyFaces(host);
      expect(faces.length).toBeGreaterThanOrEqual(MAX_PLAYERS);
      expect(new Set(faces).size).toBe(faces.length);
      for (const f of faces) expect(existsSync(path.join(PUBLIC, f)), f).toBe(true);
      // A player only looks like the host in a room of seven or more.
      expect(faces.indexOf(drawing(host, "f2"))).toBe(6);
    }
  });

  it("gives everyone in a room the same host", () => {
    expect(partyHost("game-1")).toBe(partyHost("game-1"));
    const hosts = new Set(Array.from({ length: 60 }, (_, i) => partyHost(`game-${i}`)));
    expect(hosts.size).toBe(7);
  });
});
