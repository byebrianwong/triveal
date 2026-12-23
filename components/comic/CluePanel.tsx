"use client";

import { drawing, type CastId } from "@/lib/cast/cast";
import { BALLOON_INSET, CARDS, SHEET, layoutPanel, letterGuess, type SpeakingPose } from "@/lib/cast/poses";
import { Burst } from "./Burst";
import { Drawing } from "./Drawing";
import { useMeasuredPanel } from "./useMeasuredPanel";

/** Panel backgrounds for the four clue poses, then for a wrong guess. */
export const CLUE_BACKGROUNDS = ["dots-sky", "dots-blush", "dots-sun", "rays"] as const;
export const MISS_BACKGROUND = "dots-mint";

export interface CluePanelProps {
  who: CastId;
  pose: SpeakingPose;
  /** Lettered on the character's card in the "miss" pose, and crossed out. */
  guess?: string;
  /** 1-based. */
  clueNumber: number;
  clue: string;
  caption: string;
  background: string;
  /** What solving now is worth. Left out on panels already passed. */
  worth?: number;
  /** Show the "−1" a wrong guess just cost. */
  cost?: boolean;
  /** Print the clue number in the corner. */
  numbered?: boolean;
  /** Slide in: this clue was just opened. */
  entering?: boolean;
  /** Lets a keyboard user scroll a clue too long for its balloon. */
  scrollLabel?: string;
  className?: string;
}

/**
 * One panel of the comic: a character saying a clue. The drawing is scaled to
 * whatever space the clue leaves, so the words always fit.
 */
export function CluePanel({
  who,
  pose,
  guess,
  clueNumber,
  clue,
  caption,
  background,
  worth,
  cost = false,
  numbered = false,
  entering = false,
  scrollLabel,
  className = "",
}: CluePanelProps) {
  const { size, panelRef, textRef } = useMeasuredPanel();
  const floor = size.typing ? 2 : 46;
  const { scale, hang, tail, tailJoin } = layoutPanel(who, pose, size, floor);
  const narrow = size.width < 250;
  const print = narrow
    ? "text-[16px]"
    : clue.length > 170
      ? "text-[17px]"
      : "text-[18.5px]";

  return (
    <section
      ref={panelRef}
      className={`relative overflow-hidden rounded-md border-4 border-ink ${background} ${className}`}
    >
      <div className={`absolute inset-0 ${entering ? "anim-in" : ""}`}>
        {scale > 0 && (
          <div
            aria-hidden
            className="absolute left-1/2 -ml-[220px] origin-bottom"
            style={{ bottom: floor, width: SHEET.width, height: SHEET.height, transform: `scale(${scale})` }}
          >
            <div className={`absolute inset-0 origin-[50%_95%] ${pose === 4 ? "anim-loud" : "anim-calm"}`}>
              <Drawing
                src={drawing(who, pose === "miss" ? "miss" : (`${pose}` as "1" | "2" | "3" | "4"))}
                className="block h-full w-full"
              />
              {pose === "miss" && guess && <CrossedOutGuess who={who} guess={guess} />}
            </div>
          </div>
        )}

        <div
          className="absolute flex flex-col"
          style={{ left: BALLOON_INSET, right: BALLOON_INSET, top: BALLOON_INSET, bottom: hang }}
        >
          <div className="relative mt-auto flex min-h-0 flex-col rounded-3xl border-4 border-ink bg-paper">
            <div
              className="scroll-thin min-h-0 overflow-y-auto rounded-[20px] px-[15px] pt-3 pb-[13px] focus-visible:outline-4 focus-visible:outline-focus"
              {...(scrollLabel ? { role: "region", "aria-label": scrollLabel, tabIndex: 0 } : {})}
            >
              <div ref={textRef}>
                <h2 className="sr-only-live">Clue {clueNumber}</h2>
                <p className={`font-bold leading-[1.32] text-pretty ${print}`}>{clue}</p>
              </div>
            </div>
            {scale > 0 && (
              <svg
                aria-hidden
                width="10"
                height="10"
                viewBox="0 0 10 10"
                className="absolute -left-1 top-full overflow-visible"
              >
                <path
                  d={tail}
                  transform="translate(0 4)"
                  fill="#ffffff"
                  stroke="#16130f"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <path d={tailJoin} stroke="#ffffff" strokeWidth="7" />
              </svg>
            )}
          </div>
        </div>

        {!size.typing && (
          <p
            className="absolute -bottom-1 -left-1 rounded-tr-md border-4 border-ink bg-paper px-3 pt-1.5 pb-[7px] text-[15.5px] font-bold leading-[1.2] text-balance"
            style={{ maxWidth: worth === undefined ? "88%" : "calc(100% - 92px)" }}
          >
            {caption}
          </p>
        )}

        {worth !== undefined && scale > 0 && (
          <div className="absolute right-1 bottom-1.5">
            <Burst points={worth} size={size.typing ? 74 : narrow ? 78 : 92} className={entering ? "anim-pop" : ""} />
            {cost && (
              <span
                aria-hidden
                className="absolute -left-4 -top-2.5 -rotate-[8deg] rounded-lg border-4 border-ink bg-wrong px-2 pt-[3px] pb-1 text-[18px] font-extrabold leading-none text-paper"
              >
                −1
              </span>
            )}
          </div>
        )}
      </div>

      {numbered && <PanelNumber n={clueNumber} />}
    </section>
  );
}

/** The clue number in a panel's top left corner. */
export function PanelNumber({ n }: { n: number }) {
  return (
    <span
      aria-hidden
      className="absolute left-0 top-0 rounded-br-md bg-ink px-[9px] pt-0.5 pb-1 text-[19px] font-extrabold leading-[1.2] text-paper"
    >
      {n}
    </span>
  );
}

/** The wrong guess, lettered on the character's sign with a red cross through it. */
export function CrossedOutGuess({ who, guess }: { who: CastId; guess: string }) {
  const card = CARDS[who];
  const { text, size } = letterGuess(who, guess);
  return (
    <div
      className="absolute flex h-20 items-center justify-center text-center font-extrabold leading-[1.02] [overflow-wrap:anywhere]"
      style={{
        left: card.x + SHEET.left - card.width / 2,
        top: card.y + SHEET.top - 40,
        width: card.width,
        transform: `rotate(${card.turn}deg)`,
        fontSize: size,
        color: card.ink,
      }}
    >
      <svg
        viewBox="0 0 100 60"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <path
          d="M4 6L96 54M95 5L6 55"
          stroke="#ff6b7d"
          strokeWidth="7"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="relative">{text}</span>
    </div>
  );
}
