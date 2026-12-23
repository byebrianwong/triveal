"use client";

import type { CastId } from "@/lib/cast/cast";
import type { RoundState } from "@/lib/game/roundState";
import type { RatingMode } from "@/lib/ratings/types";
import { AnswerNotes } from "./AnswerNotes";
import { ClueRecap } from "./ClueRecap";
import { SiteLinks } from "./chrome";
import { ResultHero } from "./comic/ResultHero";
import { FOOTER, TextButton } from "./comic/ui";
import { useAnswerInfo } from "./comic/useAnswerInfo";
import { useIsWide } from "./comic/useIsWide";
import { RateQuestion } from "./RateQuestion";

export interface GameLink {
  label: string;
  onClick: () => void;
}

export interface ResultScreenProps {
  who: CastId;
  round: RoundState;
  answer: string;
  questionId: string;
  mode: RatingMode;
  clues: string[];
  clueCount: number;
  /** The main buttons: a footer on phones, the top of the right column on desktop. */
  actions: React.ReactNode;
  /** Goes between the rating and the clues: daily stats, or the practice total. */
  children?: React.ReactNode;
  /**
   * Links under the clues on a phone. Desktop has them in its header already,
   * and the other single-player mode is one of `actions`.
   */
  links?: GameLink[];
  /** False when a round finished earlier is reopened. */
  animate?: boolean;
}

/** A finished round: the answer, a rating, the player's totals and the clues they saw. */
export function ResultScreen({
  who,
  round,
  answer,
  questionId,
  mode,
  clues,
  clueCount,
  actions,
  children,
  links = [],
  animate = false,
}: ResultScreenProps) {
  const wide = useIsWide();
  const info = useAnswerInfo(questionId);

  const hero = (
    <ResultHero
      who={who}
      answer={answer}
      solvedClueIndex={round.status === "won" ? round.solvedClueIndex : null}
      clueCount={clueCount}
      score={round.score}
      info={info}
      animate={animate}
      className="h-[clamp(380px,62cqh,520px)] lg:h-[clamp(460px,66cqh,600px)]"
    />
  );
  const rate = <RateQuestion who={who} questionId={questionId} mode={mode} round={round} />;
  const recap = (
    <ClueRecap
      who={who}
      clues={clues}
      clueCount={clueCount}
      lastClueIndex={round.clueIndex}
      solvedClueIndex={round.solvedClueIndex}
      wrongGuesses={round.wrongGuesses}
      showUnseen={round.status === "won"}
    />
  );

  if (wide) {
    return (
      <main className="scroll-thin min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid w-full max-w-[1344px] grid-cols-[1.15fr_1fr] items-start gap-[22px] px-8 pb-8">
          <div className="flex min-w-0 flex-col gap-3">
            {hero}
            <AnswerNotes info={info} />
          </div>
          <div className="flex min-w-0 flex-col gap-3.5">
            <div className="flex gap-2.5">{actions}</div>
            {rate}
            {children}
            {recap}
          </div>
        </div>
      </main>
    );
  }

  return (
    <>
      <main className="scroll-thin mt-2.5 flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 pb-[18px]">
        {hero}
        <AnswerNotes info={info} />
        {rate}
        {children}
        {recap}
        {links.length > 0 && (
          <nav aria-label="More" className="flex flex-none justify-center gap-[18px]">
            {links.map((link) => (
              <TextButton key={link.label} onClick={link.onClick}>
                {link.label}
              </TextButton>
            ))}
          </nav>
        )}
        <SiteLinks className="flex flex-none items-center justify-center gap-4" />
      </main>
      <div className={`${FOOTER} flex gap-2.5 pb-4 keyboard-up:hidden`}>{actions}</div>
    </>
  );
}
