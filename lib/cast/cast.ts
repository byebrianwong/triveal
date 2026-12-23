/**
 * The seven characters who host the game, and everything they say.
 *
 * A player gets one character per visit (see session.ts). The drawings are the
 * SVG files in public/cast, named by character and pose.
 *
 * To add a character: draw every pose in POSES, add its lines here, and add
 * its measurements to poses.ts. TypeScript and cast.test.ts report anything
 * missing.
 */

export const CAST_IDS = [
  "goose",
  "toaster",
  "snowman",
  "squirrel",
  "pig",
  "sheep",
  "reindeer",
] as const;

export type CastId = (typeof CAST_IDS)[number];

/**
 * 1–4 are the clue panels, in order. "miss" holds up a wrong guess, "win"
 * holds the answer's picture, "lost" is the end of a round nobody solved, "p"
 * is a pencil sketch for a panel not opened yet, and f0–f2 are the faces (bad,
 * okay, good).
 */
export const POSES = ["1", "2", "3", "4", "miss", "win", "lost", "p", "f0", "f1", "f2"] as const;

export type Pose = (typeof POSES)[number];

/** Party faces for players eight to twelve, once every character is taken. */
export const HAT_COUNT = 5;

export function isCastId(value: unknown): value is CastId {
  return CAST_IDS.includes(value as CastId);
}

/** Where a drawing is served from. */
export function drawing(who: CastId, pose: Pose): string {
  return `/cast/${who}${pose}.svg`;
}

export interface CastLines {
  /** Shouted before the answer when you solve it. */
  cheer: string;
  /** Captions for each clue panel. Three each, so a long session varies. */
  clue: readonly (readonly string[])[];
  /** Captions after a wrong guess. */
  miss: readonly string[];
  /** Said on a solve, by the clue it was solved on. */
  win: readonly string[];
  /** Said when the round ends unsolved. */
  lost: string;
}

export const CAST: Record<CastId, CastLines> = {
  goose: {
    cheer: "HONK!",
    clue: [
      [
        "The goose already knows this one.",
        "The goose has read ahead.",
        "The goose put a tie on for this.",
      ],
      [
        "The goose would like you to hurry.",
        "The goose has not blinked yet.",
        "The goose is standing very close now.",
      ],
      [
        "The goose has given up on you.",
        "The goose will be down here.",
        "The goose needs a minute.",
      ],
      [
        "The goose is basically shouting it.",
        "The goose bought this megaphone for you.",
        "The goose cannot be any clearer.",
      ],
    ],
    miss: [
      "No. The goose is embarrassed for you.",
      "No. The goose made a sign about it.",
      "No. The goose is showing everyone.",
    ],
    win: [
      "One clue. The goose bows to nobody else.",
      "Two clues. The goose is telling everyone.",
      "Three clues. The goose never doubted you. Much.",
      "Right at the end. The goose will allow it.",
    ],
    lost: "That was the answer. The goose needs a moment alone.",
  },
  toaster: {
    cheer: "DING!",
    clue: [
      [
        "The toaster is plugged in and ready.",
        "The toaster has all morning.",
        "The toaster got this one in seconds.",
      ],
      [
        "The toaster has set a timer.",
        "Tick tick tick, says the toaster.",
        "The toaster can wait. Not long, though.",
      ],
      [
        "The toaster is lying down for a bit.",
        "The toaster fell over from waiting.",
        "There are crumbs everywhere now.",
      ],
      [
        "The toaster is on fire. Please guess.",
        "The toaster is fine. Everything is fine.",
        "Someone should unplug the toaster.",
      ],
    ],
    miss: [
      "No. The toaster burnt it.",
      "No. That one is going in the bin.",
      "No. You can’t scrape that off.",
    ],
    win: [
      "One clue. Golden brown on the first try.",
      "Two clues. Lightly toasted. Perfect.",
      "Three clues. A little dark, but good.",
      "Right at the end. Crunchy, but it counts.",
    ],
    lost: "That was the answer. The toaster has unplugged itself.",
  },
  snowman: {
    cheer: "BRRRAVO!",
    clue: [
      [
        "The snowman is chill about this.",
        "The snowman has all winter.",
        "The snowman feels solid today.",
      ],
      [
        "Is it warm in here?",
        "The snowman is sweating a little.",
        "The snowman would like a fan.",
      ],
      [
        "The snowman used to be taller.",
        "The snowman is mostly scarf now.",
        "Please ignore the puddle.",
      ],
      [
        "The snowman has minutes left.",
        "Please guess before spring.",
        "The snowman is a puddle with eyes.",
      ],
    ],
    miss: [
      "No. That one left the snowman cold.",
      "No. The snowman got chills from that.",
      "No. The snowman froze when you said it.",
    ],
    win: [
      "One clue. Not one drop melted.",
      "Two clues. The snowman is still solid.",
      "Three clues. The snowman needs the freezer.",
      "Right at the end. There is some snowman left.",
    ],
    lost: "That was the answer. Someone fetch a mop.",
  },
  squirrel: {
    cheer: "CRACKED IT!",
    clue: [
      [
        "The squirrel brought a snack.",
        "The squirrel has one nut and one answer.",
        "The squirrel dressed up for this.",
      ],
      [
        "The squirrel knows. Its mouth is full.",
        "Mmmf mmf mmmf, says the squirrel.",
        "The squirrel is keeping it in its cheeks.",
      ],
      [
        "The squirrel buried the answer somewhere.",
        "It was here yesterday, says the squirrel.",
        "The squirrel is checking the garden.",
      ],
      [
        "The squirrel has had nine coffees.",
        "The squirrel can hear colors now.",
        "The squirrel hasn’t slept since clue 1.",
      ],
    ],
    miss: [
      "No. The squirrel won’t be saving that.",
      "No. The squirrel would not bury that.",
      "No. That’s a rock, not a nut.",
    ],
    win: [
      "One clue. The squirrel is giving you its nut.",
      "Two clues. That’s one for the winter pile.",
      "Three clues. The squirrel knew you had it.",
      "Right at the end. The squirrel can sleep now.",
    ],
    lost: "That was the answer. The squirrel won’t look at you.",
  },
  pig: {
    cheer: "OINK!",
    clue: [
      [
        "The pig is a very fancy pig.",
        "The pig washed for this.",
        "The pig has a good feeling about you.",
      ],
      [
        "The pig can smell the answer.",
        "The pig is sniffing you.",
        "The pig is a bit too close.",
      ],
      [
        "Wake the pig when you’re done.",
        "The pig is having a mud bath.",
        "So much for the bow tie.",
      ],
      [
        "The pig is flying. Take the hint.",
        "You said when pigs fly. Well?",
        "Look up. That’s a pig.",
      ],
    ],
    miss: [
      "No. The pig eats everything, but not that.",
      "No. Even the pig turned it down.",
      "No. That one is hogwash.",
    ],
    win: [
      "One clue. First prize, says the pig.",
      "Two clues. The pig is very proud.",
      "Three clues. Still a blue ribbon.",
      "Right at the end. The pig takes the credit.",
    ],
    lost: "That was the answer. Now it’s raining on the pig.",
  },
  sheep: {
    cheer: "BAAAM!",
    clue: [
      [
        "The sheep is not impressed yet.",
        "The sheep is chewing this over.",
        "The sheep thinks it’s obvious.",
      ],
      [
        "The sheep is staring. It won’t stop.",
        "The sheep has stopped chewing.",
        "The sheep would like a word.",
      ],
      [
        "The sheep counted itself and fell asleep.",
        "One sheep. That’s all it took.",
        "Shh. Guess quietly.",
      ],
      [
        "The sheep has nothing left to hide.",
        "The sheep gave you everything it had.",
        "It’s cold. Please guess.",
      ],
    ],
    miss: [
      "No. Now it’s stuck in the wool.",
      "No. That was a baaad guess.",
      "No. That will take weeks to brush out.",
    ],
    win: [
      "One clue. The sheep raised an eyebrow.",
      "Two clues. The sheep is telling the flock.",
      "Three clues. Warm and fuzzy, says the sheep.",
      "Right at the end. The sheep wants its wool back.",
    ],
    lost: "That was the answer. The sheep is leaving home.",
  },
  reindeer: {
    cheer: "SLEIGHED IT!",
    clue: [
      [
        "One light on. The reindeer is warming up.",
        "The reindeer checked its list twice.",
        "The reindeer put its lights up early.",
      ],
      [
        "Two lights on. Getting warmer.",
        "The reindeer can see you from here.",
        "The reindeer has heard about you.",
      ],
      [
        "Something just fell off the reindeer.",
        "The reindeer only needs one, really.",
        "The reindeer would like that back.",
      ],
      [
        "All lights on. You can’t miss it.",
        "You can see the reindeer from space.",
        "The power bill is going to be awful.",
      ],
    ],
    miss: [
      "No. That goes on the naughty list.",
      "No. The reindeer won’t deliver that.",
      "No. The reindeer hung it up as a warning.",
    ],
    win: [
      "One clue. You’re on the nice list.",
      "Two clues. The reindeer is doing laps.",
      "Three clues. The lights were worth it.",
      "Right at the end. The reindeer can land now.",
    ],
    lost: "That was the answer. The lights are off now.",
  },
};

/** Said by any character when the wrong guess was one we expected. */
export const NEAR_MISS = "Good guess. Wrong, but good.";

/** The panel pose for a clue. The last clue always gets the last pose. */
export function cluePose(clueIndex: number, clueCount: number): 0 | 1 | 2 | 3 {
  if (clueIndex >= clueCount - 1) return 3;
  return Math.min(clueIndex, 2) as 0 | 1 | 2;
}

/**
 * The caption for a clue panel. `turn` counts questions, so the next question
 * gets a different line for the same pose.
 */
export function clueCaption(who: CastId, clueIndex: number, clueCount: number, turn: number): string {
  const lines = CAST[who].clue[cluePose(clueIndex, clueCount)];
  return lines[turn % lines.length];
}

/** The caption for the nth wrong guess of a round (0-based). */
export function missCaption(who: CastId, missIndex: number, turn: number, near: boolean): string {
  if (near) return NEAR_MISS;
  const lines = CAST[who].miss;
  return lines[(missIndex + turn) % lines.length];
}

/** The heading and line on the result panel. */
export function resultLines(
  who: CastId,
  answer: string,
  solvedClueIndex: number | null,
  clueCount: number,
): { cheer: string; title: string; line: string } {
  // Answers such as "Washington, D.C." and "Jeopardy!" end the sentence themselves.
  const end = (mark: string) => (/[.!?…]$/.test(answer) ? answer : answer + mark);
  if (solvedClueIndex === null) return { cheer: "", title: end("."), line: CAST[who].lost };
  const pose = cluePose(solvedClueIndex, clueCount);
  const line = CAST[who].win[pose];
  return pose === 3
    ? { cheer: "Finally.", title: end("."), line }
    : { cheer: CAST[who].cheer, title: end("!"), line };
}
