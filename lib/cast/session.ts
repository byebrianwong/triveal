/**
 * Which character hosts, and which face each party player gets.
 *
 * Solo: one character per visit. It stays while the player keeps answering
 * questions, and once SESSION_GAP_MS passes without one, the next question
 * brings a different character. This is the same gap that splits the play
 * history into sessions, so one session has one character.
 *
 * Party: one character for the whole game, the same on every player's screen.
 */

import { hashString } from "@/lib/game/daily";
import { SESSION_GAP_MS } from "@/lib/game/history";
import { CAST_IDS, HAT_COUNT, drawing, type CastId } from "./cast";

export interface HostVisit {
  who: CastId;
  /** When the player last did something, in ms since the epoch. */
  at: number;
  /** Who hosted before, until the first move of the new visit. */
  fillingInFor?: CastId;
}

/** A random character other than `except`. `random` returns 0 up to 1. */
export function pickHost(except: CastId | null, random: () => number = Math.random): CastId {
  const pool = CAST_IDS.filter((id) => id !== except);
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

/** Carry on with the last visit's character, or start a visit with a new one. */
export function continueVisit(
  last: HostVisit | null,
  now: number,
  random: () => number = Math.random,
): HostVisit {
  if (last && now - last.at < SESSION_GAP_MS) return { ...last, at: Math.max(last.at, now) };
  if (!last) return { who: pickHost(null, random), at: now };
  return { who: pickHost(last.who, random), at: now, fillingInFor: last.who };
}

/** A party's host, worked out from the game's id so every player sees the same one. */
export function partyHost(gameId: string): CastId {
  return CAST_IDS[hashString(gameId) % CAST_IDS.length];
}

/** Characters in the order party players receive them. */
const PLAYER_ORDER: readonly CastId[] = [
  "pig",
  "toaster",
  "sheep",
  "goose",
  "reindeer",
  "squirrel",
  "snowman",
];

/**
 * A face for every seat at a party, in joining order. The host character's
 * own face is given out last, and then the party hats come out.
 */
export function partyFaces(host: CastId): string[] {
  return [
    ...PLAYER_ORDER.filter((id) => id !== host),
    host,
  ]
    .map((id) => drawing(id, "f2"))
    .concat(Array.from({ length: HAT_COUNT }, (_, i) => `/cast/hat${i + 1}.svg`));
}
