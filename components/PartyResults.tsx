"use client";

import type { PartyStateDto } from "@/app/party-actions";
import { SiteLinks } from "./chrome";
import { plural } from "./comic/Burst";
import { Drawing } from "./comic/Drawing";
import { BOX, SCROLLER, ComicButton, TextButton } from "./comic/ui";
import { partyCast } from "./partyCast";
import { PartyShell } from "./PartyShell";

type Standing = PartyStateDto["standings"][number];

/** A step for each of the first three ranks. Players who tie stand level. */
const STEPS = [
  { height: "h-[clamp(136px,28cqh,238px)]", color: "bg-sun" },
  { height: "h-[clamp(116px,19cqh,158px)]", color: "bg-paper" },
  { height: "h-[clamp(104px,14cqh,118px)]", color: "bg-blush" },
];

/** Final standings after the last round. */
export function PartyResults({
  state,
  playerId,
  onNewParty,
  onLeave,
}: {
  state: PartyStateDto;
  playerId: string;
  /** Back to creating or joining a room. */
  onNewParty: () => void;
  onLeave: () => void;
}) {
  const { faceOf } = partyCast(state);
  const [first, second, third, ...rest] = state.standings;
  // The leader stands in the middle.
  const podium = [second, first, third].filter((s): s is Standing => s !== undefined);

  const headline = !first
    ? "Game over"
    : second && second.rank === first.rank
      ? "It’s a tie!"
      : first.playerId === playerId
        ? "You win!"
        : `${first.name} wins!`;

  return (
    <PartyShell
      title="Party"
      aside="Game over"
      footer={
        <>
          <ComicButton onTang onClick={onNewParty} className="min-h-[58px] text-[19px]">
            New party
          </ComicButton>
          <TextButton onTang onClick={onLeave} className="self-center">
            Back to today&rsquo;s comic
          </TextButton>
        </>
      }
    >
      {/* With a full room of 12 the standings don't fit a phone screen, so
          they scroll. With a few players the panel fills the space. */}
      <main aria-label="Final scores" tabIndex={0} className={`${SCROLLER} min-h-0 flex-1`}>
        <div className="flex min-h-full flex-col px-4 pt-2.5 pb-3 lg:mx-auto lg:max-w-2xl">
          <section className={`${BOX} dots-sky flex flex-1 flex-col overflow-hidden`}>
            <h2 className="mx-3 mt-3.5 mb-3 text-center text-[38px] font-extrabold leading-[1.1] text-balance [overflow-wrap:anywhere]">
              {headline}
            </h2>
            <ol aria-label="Top three" className="mt-auto flex items-end justify-center gap-1.5 px-3.5">
              {podium.map((s) => {
                const step = STEPS[Math.min(s.rank, 3) - 1];
                const top = s.rank === 1;
                return (
                  <li key={s.playerId} className={`min-w-0 max-w-[200px] text-center ${top ? "flex-[1.2]" : "flex-1"}`}>
                    <Drawing
                      src={faceOf(s.playerId)}
                      className={`mx-auto mb-0.5 block ${top ? "h-[116px] w-[116px]" : "h-[92px] w-[92px]"}`}
                    />
                    <div className={`${BOX} rounded-b-none border-b-0 px-0.5 pt-2 ${step.height} ${step.color}`}>
                      <span className="block text-[34px] font-extrabold leading-none">{s.rank}</span>
                      <span className="mt-1 line-clamp-2 text-[15px] font-extrabold leading-[1.15] [overflow-wrap:anywhere] lg:text-[18px]">
                        {s.name}
                      </span>
                      <span className="text-[14.5px] font-bold whitespace-nowrap lg:text-[16px]">
                        {plural(s.score, "point")}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
            {rest.length > 0 && (
              <ol
                aria-label="Everyone else"
                start={4}
                className="flex flex-none flex-col gap-1 border-t-4 border-ink bg-paper px-3.5 pt-2.5 pb-3"
              >
                {rest.map((s) => (
                  <li
                    key={s.playerId}
                    className={`flex justify-between gap-3 rounded px-1 text-[17px] font-bold ${
                      s.playerId === playerId ? "bg-sun" : ""
                    }`}
                  >
                    <span className="min-w-0 truncate">
                      {s.rank}. {s.name}
                    </span>
                    <span className="flex-none">{plural(s.score, "point")}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <SiteLinks className="mt-2 flex flex-none items-center justify-center gap-4 lg:hidden" />
        </div>
      </main>
    </PartyShell>
  );
}
