"use client";

import { useCallback, useEffect, useState } from "react";
import { leavePartyRoom } from "@/app/party-actions";
import { partyRealtimeConfigured } from "@/lib/supabase/browserClient";
import { PartyEntry, type PartyIdentity } from "./PartyEntry";
import { PartyLobby } from "./PartyLobby";
import { PartyResults } from "./PartyResults";
import { PartyRound } from "./PartyRound";
import { usePartyState } from "./usePartyState";
import { StageLoading } from "./chrome";
import { drawing } from "@/lib/cast/cast";
import { Drawing } from "./comic/Drawing";
import { BOX, ComicButton } from "./comic/ui";
import { PartyShell } from "./PartyShell";

// Exported so stories can put a player in a room, as a refresh would.
export const IDENTITY_KEY = "triveal:party";
// Key before the Cluedown → Triveal rename, read once as a fallback so the
// rename doesn't eject players already sitting in a room.
const LEGACY_IDENTITY_KEY = "cluedown:party";

/** Party mode: entry → lobby → rounds → results, driven by live game state. */
export function PartyGame({ onExit }: { onExit: () => void }) {
  const [identity, setIdentity] = useState<PartyIdentity | null>(null);
  const [ready, setReady] = useState(false);

  // Restore any in-progress identity (survives refresh). Deferred so no
  // setState runs synchronously in the effect body.
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      try {
        let raw = localStorage.getItem(IDENTITY_KEY);
        if (!raw) {
          raw = localStorage.getItem(LEGACY_IDENTITY_KEY);
          if (raw) {
            localStorage.setItem(IDENTITY_KEY, raw);
            localStorage.removeItem(LEGACY_IDENTITY_KEY);
          }
        }
        if (raw) setIdentity(JSON.parse(raw) as PartyIdentity);
      } catch {
        // ignore malformed storage
      }
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const enter = useCallback((id: PartyIdentity) => {
    try {
      localStorage.setItem(IDENTITY_KEY, JSON.stringify(id));
    } catch {
      // storage blocked — the session still works in-memory
    }
    setIdentity(id);
  }, []);

  const forgetRoom = useCallback(() => {
    try {
      localStorage.removeItem(IDENTITY_KEY);
    } catch {
      // ignore
    }
    setIdentity(null);
  }, []);

  const leave = useCallback(() => {
    // Not waited for: the player is on their way out whether or not it works.
    if (identity) void leavePartyRoom(identity.gameId, identity.playerId).catch(() => {});
    forgetRoom();
    onExit();
  }, [identity, forgetRoom, onExit]);

  const { state, error } = usePartyState(identity?.gameId ?? null, identity?.playerId ?? null);

  if (!ready) return <StageLoading label="Setting up the party…" />;

  if (!partyRealtimeConfigured()) {
    return (
      <Trouble title="Party mode isn’t set up yet" button="Back to today’s comic" onClick={onExit}>
        This copy of the game has no Supabase project, so there are no party rooms. The daily and
        practice work without it.
      </Trouble>
    );
  }

  if (!identity) return <PartyEntry onEntered={enter} onCancel={onExit} />;

  if (error) {
    return (
      <Trouble title="Something went wrong" button="Leave game" onClick={leave}>
        {error}
      </Trouble>
    );
  }

  if (!state) return <StageLoading label="Finding the room…" />;

  if (state.status === "lobby") {
    return <PartyLobby state={state} playerId={identity.playerId} onLeave={leave} />;
  }
  if (state.status === "finished") {
    return (
      <PartyResults
        state={state}
        playerId={identity.playerId}
        onNewParty={forgetRoom}
        onLeave={leave}
      />
    );
  }
  if (state.round) {
    return <PartyRound state={state} playerId={identity.playerId} onLeave={leave} />;
  }
  return <StageLoading label="Finding the room…" />;
}

/** A party screen that can't go on, with one way out. */
function Trouble({
  title,
  button,
  onClick,
  children,
}: {
  title: string;
  button: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <PartyShell
      title="Party"
      footer={
        <ComicButton onTang onClick={onClick} className="min-h-[58px] text-[19px]">
          {button}
        </ComicButton>
      }
    >
      <main
        className={`${BOX} dots-ash relative mx-4 mt-2.5 mb-3 flex min-h-0 flex-1 flex-col overflow-hidden lg:mx-auto lg:w-full lg:max-w-2xl`}
      >
        <div className="relative z-10 m-2.5 rounded-3xl border-4 border-ink bg-paper px-[15px] pt-3 pb-[13px]">
          <h2 className="text-[24px] font-extrabold leading-[1.15]">{title}</h2>
          <p className="mt-1 text-[16.5px] font-bold leading-[1.35]">{children}</p>
        </div>
        <Drawing
          src={drawing("sheep", "lost")}
          className="absolute -bottom-1 left-1/2 -ml-[165px] h-[274px] w-[330px]"
        />
      </main>
    </PartyShell>
  );
}
