"use client";

import { useState } from "react";
import { startPartyGame, type PartyStateDto } from "@/app/party-actions";
import { Drawing } from "./comic/Drawing";
import { BOX, SCROLLER, ComicButton, TextButton } from "./comic/ui";
import { plural } from "./comic/Burst";
import { EnterHint, useEnterKey } from "./keyboard";
import { partyCast } from "./partyCast";
import { PartyError, PartyShell } from "./PartyShell";

/** Waiting room: room code to share, player list, host start button. */
export function PartyLobby({
  state,
  playerId,
  onLeave,
}: {
  state: PartyStateDto;
  playerId: string;
  onLeave: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const started = await startPartyGame(state.gameId, playerId);
      // Stays busy on success, until the room's state brings in round one.
      if (started.ok) return;
      setError(started.error);
    } catch {
      setError("Could not start the game. Check your connection and try again.");
    }
    setBusy(false);
  }

  const canStart = state.youAreHost && !busy && state.players.length >= 1;
  useEnterKey(start, canStart);

  const { faceOf } = partyCast(state);

  return (
    <PartyShell
      title="Party"
      aside={plural(state.players.length, "player")}
      footer={
        <>
          {error && <PartyError>{error}</PartyError>}
          {state.youAreHost ? (
            <ComicButton
              onTang
              disabled={!canStart}
              onClick={start}
              aria-keyshortcuts="Enter"
              className="min-h-[58px] text-[19px]"
            >
              {busy ? (
                "Starting…"
              ) : (
                <>
                  Start game, {plural(state.totalRounds, "round")}
                  <EnterHint />
                </>
              )}
            </ComicButton>
          ) : (
            <p className="py-2 text-center text-[17px] font-bold">Waiting for the host to start…</p>
          )}
          <TextButton onTang onClick={onLeave} className="self-center">
            Leave room
          </TextButton>
        </>
      }
    >
      <main className="flex min-h-0 flex-1 flex-col lg:mx-auto lg:w-full lg:max-w-3xl">
        <div className={`${BOX} dots-sun mx-4 mt-2.5 flex-none px-3 pt-2.5 pb-3 text-center`}>
          <p className="text-[16px] font-bold">Room code</p>
          <p className="indent-[6px] text-[72px] font-extrabold leading-none tracking-[6px] stage-short:text-[52px]">
            {state.roomCode}
          </p>
          <p className="mt-1 text-[15px] font-bold">Friends type this in to join.</p>
        </div>

        {/* A room holds up to 12 players, and that list doesn't fit a phone screen. */}
        <div role="region" aria-label="Who’s here" tabIndex={0} className={`${SCROLLER} flex min-h-0 flex-1 flex-col`}>
          <ul
            aria-label="Players"
            className="my-auto grid flex-none grid-cols-3 gap-x-2 gap-y-4 px-4 py-3 lg:grid-cols-6"
          >
            {state.players.map((p) => (
              <li key={p.id} className="flex flex-col text-center">
                <Drawing src={faceOf(p.id)} className="mx-auto mb-0.5 block h-[108px] w-[108px] stage-short:h-20 stage-short:w-20" />
                <div
                  className={`${BOX} flex-1 px-1 pt-1 pb-1.5 text-[17px] font-extrabold leading-[1.15] [overflow-wrap:anywhere] ${
                    p.id === playerId ? "bg-sun" : "bg-paper"
                  }`}
                >
                  {p.name}
                  {(p.id === playerId || p.isHost) && (
                    <span className="block text-[14px] font-bold">
                      {[p.id === playerId && "you", p.isHost && "host"].filter(Boolean).join(", ")}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </PartyShell>
  );
}
