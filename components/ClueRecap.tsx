import { cluePose, drawing, type CastId } from "@/lib/cast/cast";
import type { WrongGuess } from "@/lib/game/roundState";
import { CLUE_BACKGROUNDS, MISS_BACKGROUND } from "./comic/CluePanel";
import { Drawing } from "./comic/Drawing";

interface ClueRecapProps {
  who: CastId;
  clues: string[];
  /** How many clues the question has, when `clues` holds only those seen. */
  clueCount?: number;
  /** 0-based index of the last clue the player actually reached. */
  lastClueIndex: number;
  /** 0-based index of the clue that was solved. */
  solvedClueIndex?: number | null;
  wrongGuesses: WrongGuess[];
  /**
   * Also list the clues the player never reached. Set it when they solved the
   * question. Leave it off when they gave up, so the question still has unseen
   * clues if it comes up again in practice.
   */
  showUnseen?: boolean;
}

const HEADING = "mb-2 text-[19px] font-extrabold leading-[1.2]";

/**
 * The clues of a finished round, as small panels. The ones the player saw come
 * first, with any wrong guesses. After a solve, the rest follow under their
 * own heading.
 */
export function ClueRecap({
  who,
  clues,
  clueCount = clues.length,
  lastClueIndex,
  solvedClueIndex = null,
  wrongGuesses,
  showUnseen = false,
}: ClueRecapProps) {
  const seenCount = lastClueIndex + 1;
  const shown = clues.slice(0, seenCount);
  const unseen = showUnseen ? clues.slice(seenCount) : [];
  if (shown.length === 0) return null;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <section>
        <h3 className={HEADING}>
          Clues you saw
          {shown.length < clueCount && (
            <span className="text-[15px] font-bold">
              {" "}
              ({shown.length} of {clueCount})
            </span>
          )}
        </h3>
        <ClueList {...{ who, shown, clueCount, solvedClueIndex, wrongGuesses }} />
      </section>
      {unseen.length > 0 && (
        <section>
          <h3 className={HEADING}>Clues you didn&rsquo;t get to</h3>
          <ClueList {...{ who, clueCount }} shown={unseen} firstClueIndex={seenCount} />
        </section>
      )}
    </div>
  );
}

/** One row per clue: the character's drawing, the clue, and any wrong guess on it. */
export function ClueList({
  who,
  shown,
  firstClueIndex = 0,
  clueCount,
  solvedClueIndex = null,
  wrongGuesses = [],
}: {
  who: CastId;
  shown: string[];
  /** 0-based index of the first clue in `shown`. */
  firstClueIndex?: number;
  clueCount: number;
  solvedClueIndex?: number | null;
  wrongGuesses?: WrongGuess[];
}) {
  return (
    <ol start={firstClueIndex + 1} className="flex flex-col gap-2">
      {shown.map((text, offset) => {
        const i = firstClueIndex + offset;
        const solved = i === solvedClueIndex;
        const miss = wrongGuesses.find((g) => g.clueIndex === i);
        const pose = cluePose(i, clueCount);
        const background = solved ? "dots-sky" : miss ? MISS_BACKGROUND : CLUE_BACKGROUNDS[pose];
        const src = drawing(who, solved ? "f2" : miss ? "miss" : (`${pose + 1}` as "1"));
        return (
          <li key={i} className="flex overflow-hidden rounded-md border-4 border-ink bg-paper">
            <div className={`relative min-h-[78px] w-[92px] flex-none border-r-4 border-ink ${background}`}>
              <Drawing
                src={src}
                className={`absolute bottom-0 left-0 h-[78px] w-[88px] ${solved ? "object-contain" : "object-cover"}`}
              />
              <span
                aria-hidden
                className="absolute left-0 top-0 bg-ink px-[5px] pt-px pb-0.5 text-[14px] font-extrabold leading-[1.2] text-paper"
              >
                {i + 1}
              </span>
            </div>
            <div className="min-w-0 flex-1 px-3 pt-2 pb-2.5">
              <p className="text-[15.5px] leading-[1.32] lg:text-[16.5px]">{text}</p>
              {miss && (
                <p className="mt-1 text-[15px] font-bold [overflow-wrap:anywhere]">
                  You said{" "}
                  <s className="decoration-[#e5243b] decoration-[3px]">{miss.guess}</s>
                </p>
              )}
              {solved && <p className="mt-1 text-[15px] font-bold">You got it here.</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
