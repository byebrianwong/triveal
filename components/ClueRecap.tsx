"use client";

import type { WrongGuess } from "@/lib/game/roundState";
import { PastClue } from "./ClueStack";

interface ClueRecapProps {
  clues: string[];
  /** 0-based index of the last clue the player actually reached. */
  lastClueIndex: number;
  wrongGuesses: WrongGuess[];
  /**
   * Also list the clues the player never reached. Set it when they solved the
   * question. Leave it off when they gave up, so the question still has unseen
   * clues if it comes up again in practice.
   */
  showUnseen?: boolean;
}

const HEADING = "mb-2 text-[10.5px] uppercase tracking-[2px] text-lav lg:mb-3 lg:text-[12.5px]";

/**
 * The clues, kept on screen once the round is over so the player can check
 * them against the answer. The clues they saw come first, with any wrong
 * guesses. After a solve, the rest of the clues follow under their own heading.
 */
export function ClueRecap({ clues, lastClueIndex, wrongGuesses, showUnseen = false }: ClueRecapProps) {
  const seenCount = lastClueIndex + 1;
  const seen = clues.slice(0, seenCount);
  const unseen = clues.slice(seenCount);
  if (seen.length === 0) return null;

  return (
    <>
      <section className="mt-7 w-full text-left lg:mt-8">
        <h3 className={HEADING}>
          Clues you saw
          {unseen.length > 0 && (
            <span className="normal-case tracking-normal text-lav-lt">
              {" "}
              · {seen.length} of {clues.length}
            </span>
          )}
        </h3>
        <div className="flex flex-col gap-2.5 lg:gap-3">
          {seen.map((text, i) => (
            <PastClue
              key={i}
              index={i}
              text={text}
              miss={wrongGuesses.find((g) => g.clueIndex === i)}
            />
          ))}
        </div>
      </section>

      {showUnseen && unseen.length > 0 && (
        <section className="mt-6 w-full text-left lg:mt-7">
          <h3 className={HEADING}>Clues you didn&rsquo;t get to</h3>
          <div className="flex flex-col gap-2.5 lg:gap-3">
            {unseen.map((text, i) => (
              <PastClue key={i} index={seenCount + i} text={text} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
