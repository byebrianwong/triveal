"use client";

import { useEffect, useRef, useState } from "react";
import { createPartyRoom, joinPartyRoom } from "@/app/party-actions";
import { ROOM_CODE_LENGTH } from "@/lib/game/party";
import { CAST_IDS, drawing } from "@/lib/cast/cast";
import { Drawing } from "./comic/Drawing";
import { BOX, ComicButton, TextButton } from "./comic/ui";
import { focusForTyping } from "./keyboard";
import { PartyError, PartyShell } from "./PartyShell";

export interface PartyIdentity {
  gameId: string;
  playerId: string;
}

/** Create a new room or join one by code. */
export function PartyEntry({
  onEntered,
  onCancel,
}: {
  onEntered: (id: PartyIdentity) => void;
  onCancel: () => void;
}) {
  const [tab, setTab] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  // Opening the screen, or switching to "Join room", lands the caret in the
  // first field still to fill in. Reads the name through the ref so typing
  // it doesn't re-run this and yank the caret into the code box.
  useEffect(() => {
    const named = Boolean(nameRef.current?.value.trim());
    focusForTyping(tab === "join" && named ? codeRef.current : nameRef.current);
  }, [tab]);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const room = await createPartyRoom(name);
      if (room.ok) return onEntered({ gameId: room.gameId, playerId: room.playerId });
      setError(room.error);
    } catch {
      setError("Could not create the room. Check your connection and try again.");
    }
    setBusy(false);
  }

  async function join() {
    setBusy(true);
    setError(null);
    try {
      const room = await joinPartyRoom(code, name);
      if (room.ok) return onEntered({ gameId: room.gameId, playerId: room.playerId });
      setError(room.error);
    } catch {
      setError("Could not join the room. Check your connection and try again.");
    }
    setBusy(false);
  }

  const canSubmit = name.trim().length > 0 && (tab === "create" || code.trim().length === ROOM_CODE_LENGTH);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !canSubmit) return;
    if (tab === "create") void create();
    else void join();
  }

  const field = "field field-on-pale h-14 w-full rounded-lg px-3.5 text-[19px] font-bold text-ink";

  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <PartyShell
        title="Party"
        aside="Up to 12 players, one room"
        footer={
          <>
            {error && <PartyError>{error}</PartyError>}
            <ComicButton
              type="submit"
              onTang
              disabled={busy || !canSubmit}
              className="min-h-[58px] text-[19px]"
            >
              {tab === "create" ? "Open the room" : "Go in"}
            </ComicButton>
            <TextButton onTang onClick={onCancel} className="self-center keyboard-up:hidden">
              Back to today&rsquo;s comic
            </TextButton>
          </>
        }
      >
        <main
          className={`${BOX} dots-sky scroll-thin mx-4 mt-2.5 mb-3 flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto lg:mx-auto lg:w-full lg:max-w-2xl`}
        >
          <div className="mx-auto flex w-full max-w-md flex-none flex-col gap-3.5 p-3.5 lg:pt-6">
            <div role="group" aria-label="Create or join" className="flex gap-2.5">
              {(["create", "join"] as const).map((t) => (
                <ComicButton
                  key={t}
                  tone={tab === t ? "sun" : "paper"}
                  aria-pressed={tab === t}
                  onClick={() => {
                    setTab(t);
                    setError(null);
                  }}
                  className="flex-1 !px-1.5"
                >
                  {t === "create" ? "Create room" : "Join room"}
                </ComicButton>
              ))}
            </div>

            <label className="flex flex-col gap-1 text-[16px] font-bold">
              Your name
              <input
                ref={nameRef}
                className={field}
                value={name}
                maxLength={24}
                autoComplete="off"
                onChange={(e) => setName(e.target.value)}
              />
            </label>

            {tab === "join" && (
              <label className="flex flex-col gap-1 text-[16px] font-bold">
                Room code
                <input
                  ref={codeRef}
                  className={`${field} !text-[26px] !font-extrabold uppercase tracking-[0.3em]`}
                  value={code}
                  maxLength={ROOM_CODE_LENGTH}
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
              </label>
            )}
          </div>
          <div
            aria-hidden
            className="mx-auto mt-auto flex w-full max-w-md flex-none flex-wrap justify-center px-2 pb-1 keyboard-up:hidden"
          >
            {CAST_IDS.map((who) => (
              <Drawing key={who} src={drawing(who, "f2")} className="h-[78px] w-[78px] stage-short:h-14 stage-short:w-14" />
            ))}
          </div>
        </main>
      </PartyShell>
    </form>
  );
}
