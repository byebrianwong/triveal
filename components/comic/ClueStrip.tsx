"use client";

import { useState } from "react";
import { clueCaption, cluePose, drawing, missCaption, type CastId } from "@/lib/cast/cast";
import type { SpeakingPose } from "@/lib/cast/poses";
import type { WrongGuess } from "@/lib/game/roundState";
import { currentNetValue } from "@/lib/game/scoring";
import { CLUE_BACKGROUNDS, CluePanel, MISS_BACKGROUND, PanelNumber } from "./CluePanel";
import { Drawing } from "./Drawing";
import { useIsWide } from "./useIsWide";

/** The character's reaction to a wrong guess that was just made. */
export interface Reaction {
  /** The guess. Empty when it is not known, such as after a reload. */
  guess: string;
  /** It was one of the wrong answers we expected. */
  near: boolean;
}

export interface ClueStripProps {
  who: CastId;
  /** Counts questions, so the captions change from one to the next. */
  turn: number;
  /** The clues opened so far, or all of them. Later ones are never shown. */
  clues: string[];
  clueCount: number;
  clueIndex: number;
  wrongGuesses: readonly WrongGuess[];
  /** How many wrong guesses count against the score. */
  penalty: number;
  reaction: Reaction | null;
  /** Replaces the first caption, for a character's first question. */
  greeting?: string;
  /** Slide the newest panel in. False when a saved round is reopened. */
  animate: boolean;
}

/**
 * The clues of a round as a comic strip.
 *
 * On a phone there is one big panel, with small ones above it to go back and
 * reread earlier clues. On a desktop every panel is on screen at once.
 */
export function ClueStrip(props: ClueStripProps) {
  return useIsWide() ? <WideStrip {...props} /> : <PhoneStrip {...props} />;
}

const speaking = (clueIndex: number, clueCount: number) =>
  (cluePose(clueIndex, clueCount) + 1) as SpeakingPose;

const background = (clueIndex: number, clueCount: number) =>
  CLUE_BACKGROUNDS[cluePose(clueIndex, clueCount)];

function PhoneStrip({
  who,
  turn,
  clues,
  clueCount,
  clueIndex,
  wrongGuesses,
  penalty,
  reaction,
  greeting,
  animate,
}: ClueStripProps) {
  // The panel being reread, kept with the clue that was newest when it was
  // chosen. When a new clue opens the two no longer match, so the strip goes
  // to the new one.
  const [reread, setReread] = useState({ newest: -1, index: 0 });
  const shown = reread.newest === clueIndex ? reread.index : clueIndex;
  const onNewest = shown === clueIndex;
  const reacting = onNewest ? reaction : null;

  return (
    <>
      <div
        role="group"
        aria-label="Panels so far"
        className="mx-4 mt-2 flex flex-none gap-2 keyboard-up:hidden"
      >
        {Array.from({ length: clueCount }, (_, i) => {
          const open = i <= clueIndex;
          const missed = wrongGuesses.some((g) => g.clueIndex === i);
          const worth = currentNetValue(i, penalty);
          return (
            <button
              key={i}
              type="button"
              disabled={!open}
              onClick={() => setReread({ newest: clueIndex, index: i })}
              aria-label={
                open
                  ? `Read panel ${i + 1}${missed ? ", wrong guess" : ""}`
                  : `Panel ${i + 1}, not drawn yet, worth ${worth}`
              }
              aria-current={i === shown ? "true" : undefined}
              className={`press relative h-[68px] flex-1 overflow-hidden rounded-[5px] border-4 stage-short:h-11 ${
                i === shown ? "border-focus" : "border-ink"
              } ${open ? background(i, clueCount) : "bg-paper"}`}
            >
              {open ? (
                <Drawing
                  src={drawing(who, `${cluePose(i, clueCount) + 1}` as "1")}
                  className="absolute -bottom-[3px] left-1/2 -ml-[38px] h-[63px] w-[76px] stage-short:hidden"
                />
              ) : (
                <>
                  <span className="block text-[24px] font-extrabold leading-none stage-short:text-[20px]">
                    {worth}
                  </span>
                  <span className="block text-[14px] font-bold leading-[1.1] stage-short:hidden">points</span>
                </>
              )}
              {missed && (
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className="absolute right-0.5 bottom-0.5 h-6 w-6"
                  strokeLinecap="round"
                >
                  <path d="M5 5L19 19M19 5L5 19" stroke="#16130f" strokeWidth="9" />
                  <path d="M5 5L19 19M19 5L5 19" stroke="#ff4a5f" strokeWidth="4.5" />
                </svg>
              )}
              <span
                aria-hidden
                className="absolute left-0 top-0 min-w-5 bg-ink px-[3px] pt-px pb-0.5 text-[14px] font-extrabold leading-[1.2] text-paper"
              >
                {i + 1}
              </span>
            </button>
          );
        })}
      </div>

      <main className="mx-4 mt-2.5 mb-3 flex min-h-0 flex-1 flex-col">
        <CluePanel
          // A fresh panel each time, so it is measured before it is painted.
          key={`${shown}-${reacting ? "miss" : "clue"}`}
          who={who}
          pose={reacting ? "miss" : speaking(shown, clueCount)}
          guess={reacting?.guess}
          clueNumber={shown + 1}
          clue={clues[shown]}
          caption={
            reacting
              ? missCaption(who, Math.max(0, wrongGuesses.length - 1), turn, reacting.near)
              : (shown === 0 && greeting) || clueCaption(who, shown, clueCount, turn)
          }
          background={reacting ? MISS_BACKGROUND : background(shown, clueCount)}
          worth={currentNetValue(clueIndex, penalty)}
          cost={reacting !== null && penalty > 0}
          entering={animate && onNewest && reread.newest !== clueIndex}
          scrollLabel="Clues"
          className="min-h-0 flex-1"
        />
      </main>
    </>
  );
}

function WideStrip({
  who,
  turn,
  clues,
  clueCount,
  clueIndex,
  wrongGuesses,
  penalty,
  reaction,
  greeting,
  animate,
}: ClueStripProps) {
  return (
    <main
      className="mx-auto grid min-h-[420px] w-full max-w-[1344px] flex-[1000_1_auto] gap-3.5 px-8 pb-[18px] [max-height:738px]"
      style={{ gridTemplateColumns: `repeat(${clueCount}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: clueCount }, (_, i) => {
        const newest = i === clueIndex;
        const ring = newest ? "!border-focus" : "";
        if (i > clueIndex) {
          return (
            <section
              key={i}
              aria-label={`Clue ${i + 1}, not drawn yet`}
              className="relative overflow-hidden rounded-md border-4 border-ink bg-paper"
            >
              <Drawing
                src={drawing(who, "p")}
                className="absolute bottom-10 left-1/2 -ml-[140px] h-[233px] w-[280px] opacity-55"
              />
              <p className="absolute inset-x-0 top-[18%] text-center">
                <span className="block text-[64px] font-extrabold leading-none">
                  {currentNetValue(i, penalty)}
                </span>
                <span className="text-[19px] font-bold">points</span>
              </p>
              <PanelNumber n={i + 1} />
            </section>
          );
        }
        const nth = wrongGuesses.findIndex((g) => g.clueIndex === i);
        // A wrong guess stays on the panel it was made on. In a party the
        // guess locks you out of the newest panel, which reacts the same way.
        const missed = nth >= 0;
        const justNow = missed && nth === wrongGuesses.length - 1 && reaction;
        return (
          <CluePanel
            key={`${i}-${missed ? "miss" : "clue"}`}
            who={who}
            pose={missed ? "miss" : speaking(i, clueCount)}
            guess={missed ? wrongGuesses[nth].guess : undefined}
            clueNumber={i + 1}
            clue={clues[i]}
            caption={
              missed
                ? missCaption(who, nth, turn, justNow ? justNow.near : false)
                : (i === 0 && greeting) || clueCaption(who, i, clueCount, turn)
            }
            background={missed ? MISS_BACKGROUND : background(i, clueCount)}
            worth={newest ? currentNetValue(clueIndex, penalty) : undefined}
            cost={newest && reaction !== null && penalty > 0}
            numbered
            entering={animate && newest && !missed}
            scrollLabel={newest ? "Clues" : undefined}
            className={ring}
          />
        );
      })}
    </main>
  );
}
