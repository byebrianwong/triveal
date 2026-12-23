"use client";

import Image from "next/image";
import { drawing, resultLines, type CastId } from "@/lib/cast/cast";
import { FRAMES, SHEET } from "@/lib/cast/poses";
import type { AnswerInfo } from "@/lib/questions/answerInfo";
import { Burst } from "./Burst";
import { Drawing } from "./Drawing";
import { PinnedPrint } from "./PinnedPrint";
import { pictureFit, type Picture } from "./picture";
import { useMeasuredPanel } from "./useMeasuredPanel";

/**
 * The big panel after a round: the character holding up the answer's picture,
 * or hanging its head when nobody got it.
 */
export function ResultHero({
  who,
  answer,
  solvedClueIndex,
  clueCount,
  score,
  info,
  animate,
  className = "",
}: {
  who: CastId;
  answer: string;
  /** null when the round was lost. */
  solvedClueIndex: number | null;
  clueCount: number;
  score: number;
  /** undefined while it loads. */
  info: AnswerInfo | null | undefined;
  animate: boolean;
  className?: string;
}) {
  const { size, panelRef, textRef } = useMeasuredPanel();
  const won = solvedClueIndex !== null;
  const { cheer, title, line } = resultLines(who, answer, solvedClueIndex, clueCount);
  const letters = answer.length + (cheer ? cheer.length + 1 : 0);
  const print = letters <= 15 ? "text-[33px]" : letters <= 24 ? "text-[28px]" : "text-[24px]";
  const picture = info?.image ?? null;
  const top = 10 + size.balloon;
  const below = size.height - top;

  return (
    <section
      ref={panelRef}
      className={`relative flex-none overflow-hidden rounded-md border-4 border-ink ${
        won ? "dots-sky" : "dots-ash"
      } ${className}`}
    >
      {won ? (
        <HeldFrame
          who={who}
          scale={Math.min(size.width / 428, (below - 6) / 440, 1.2)}
          picture={picture}
          score={score}
          showScore={info !== undefined && !picture}
        />
      ) : (
        <>
          {picture && (
            <PinnedPrint
              picture={picture}
              top={top + 16}
              space={{ width: Math.min(size.width * 0.86, 440), height: Math.max(80, below - 130) }}
            />
          )}
          <Drawing
            src={drawing(who, "lost")}
            className="absolute left-1/2 origin-bottom"
            style={{
              bottom: picture ? -4 : 0,
              width: SHEET.width,
              height: SHEET.height,
              marginLeft: -SHEET.width / 2,
              transform: `scale(${picture ? Math.min(0.62, size.width / 640) : Math.min(1.1, size.width / 364, (below - 6) / SHEET.height)})`,
            }}
          />
        </>
      )}

      <div className="absolute inset-x-2.5 top-2.5 rounded-3xl border-4 border-ink bg-paper px-[15px] pt-3 pb-[13px]">
        <div ref={textRef}>
          <h2 className={`font-extrabold leading-[1.1] text-balance [overflow-wrap:anywhere] ${print}`}>
            {/* Two unbreakable parts, so a line never ends mid-cheer. */}
            {cheer && <span className="mr-[.28em] inline-block">{cheer}</span>}
            <span className="inline-block">{title}</span>
          </h2>
          <p className="mt-1 text-[16.5px] font-bold leading-[1.28] text-pretty">{line}</p>
        </div>
      </div>

      {won && (info === undefined || picture) && (
        <div className="absolute right-1 bottom-1.5">
          <Burst points={score} plus size={100} className={animate ? "anim-pop" : ""} />
        </div>
      )}
    </section>
  );
}

/** The winning pose, with the picture (or the score) inside its frame. */
function HeldFrame({
  who,
  scale,
  picture,
  score,
  showScore,
}: {
  who: CastId;
  scale: number;
  picture: Picture | null;
  score: number;
  showScore: boolean;
}) {
  const frame = FRAMES[who];
  return (
    <div
      className="absolute bottom-0 left-1/2 -ml-[220px] h-[440px] w-[440px] origin-bottom"
      style={{ transform: `scale(${scale})` }}
    >
      <div className="anim-won absolute inset-0 origin-[50%_95%]">
        <Drawing src={drawing(who, "win")} className="block h-full w-full" />
        {picture && (
          <>
            <div className="absolute inset-0" style={{ clipPath: `path("${frame.path}")` }}>
              <div
                className="absolute bg-paper"
                style={{ left: frame.x, top: frame.y, width: frame.width, height: frame.height }}
              >
                <Image
                  src={picture.src}
                  alt={picture.alt}
                  fill
                  sizes="(min-width: 64rem) 310px, 240px"
                  style={pictureFit(picture, frame.width / frame.height)}
                />
              </div>
            </div>
            <svg aria-hidden viewBox="0 0 440 440" className="absolute inset-0 h-full w-full">
              <path d={frame.path} fill="none" stroke="#16130f" strokeWidth="6" />
            </svg>
          </>
        )}
        {showScore && (
          <div
            className="absolute -mt-[92px] -ml-[92px]"
            style={{ left: frame.x + frame.width / 2, top: frame.y + frame.height / 2 }}
          >
            <Burst points={score} plus size={184} />
          </div>
        )}
      </div>
    </div>
  );
}
