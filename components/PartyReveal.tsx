"use client";

import type { PartyRoundDto } from "@/app/party-actions";
import { drawing, type CastId } from "@/lib/cast/cast";
import { clueValue } from "@/lib/game/scoring";
import type { AnswerInfo } from "@/lib/questions/answerInfo";
import { Burst } from "./comic/Burst";
import { Drawing } from "./comic/Drawing";
import { PinnedPrint } from "./comic/PinnedPrint";
import { useMeasuredPanel } from "./comic/useMeasuredPanel";

/** The end of a party round: who got it, what it was, and its picture. */
export function PartyReveal({
  host,
  round,
  winnerFace,
  info,
}: {
  host: CastId;
  round: PartyRoundDto;
  winnerFace: string | null;
  info: AnswerInfo | null | undefined;
}) {
  const { size, panelRef, textRef } = useMeasuredPanel();
  const picture = info?.image ?? null;
  const headline = !round.winner
    ? "Nobody got it."
    : round.youWon
      ? "You got it first!"
      : `${round.winner.name} got it first!`;

  return (
    <section
      ref={panelRef}
      className={`relative h-[clamp(340px,56cqh,460px)] flex-none overflow-hidden rounded-md border-4 border-ink ${
        round.winner ? "dots-sky" : "dots-ash"
      }`}
    >
      {picture && (
        <PinnedPrint
          picture={picture}
          top={10 + size.balloon + 14}
          space={{
            width: Math.min(size.width * 0.86, 440),
            height: Math.max(90, size.height - size.balloon - 154),
          }}
        />
      )}
      {winnerFace ? (
        <Drawing
          src={winnerFace}
          className={`anim-won absolute bottom-2 left-1/2 ${
            picture ? "-ml-[84px] h-[168px] w-[168px]" : "-ml-[120px] h-60 w-60"
          }`}
        />
      ) : (
        <Drawing
          src={drawing(host, "lost")}
          className={`absolute bottom-0 left-1/2 ${
            picture ? "-ml-24 h-40 w-48" : "-ml-[165px] h-[274px] w-[330px]"
          }`}
        />
      )}
      <div className="absolute inset-x-2.5 top-2.5 rounded-3xl border-4 border-ink bg-paper px-[15px] pt-3 pb-[13px]">
        <div ref={textRef}>
          <h2 className="text-[28px] font-extrabold leading-[1.1] text-balance [overflow-wrap:anywhere]">
            {headline}
          </h2>
          {round.answer && (
            <p className="mt-[3px] text-[17px] font-bold leading-[1.25]">It was {round.answer}.</p>
          )}
        </div>
      </div>
      {round.winner && (
        <div className="absolute right-1 bottom-1.5">
          <Burst points={clueValue(round.clueIndex)} plus size={100} className="anim-pop" />
        </div>
      )}
    </section>
  );
}
