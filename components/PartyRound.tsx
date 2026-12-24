"use client";

import { useEffect, useRef, useState } from "react";
import {
  revealNextPartyClue,
  startNextPartyRound,
  submitPartyGuess,
  type PartyStateDto,
} from "@/app/party-actions";
import type { WrongGuess } from "@/lib/game/roundState";
import { clueValue } from "@/lib/game/scoring";
import { AnswerNotes } from "./AnswerNotes";
import { ClueRecap } from "./ClueRecap";
import { ClueStrip } from "./comic/ClueStrip";
import { Drawing } from "./comic/Drawing";
import { SCROLLER, ComicButton, TextButton } from "./comic/ui";
import { useAnswerInfo } from "./comic/useAnswerInfo";
import { ENTER_ARM_DELAY_MS, EnterHint, focusForTyping, useEnterKey } from "./keyboard";
import { partyCast } from "./partyCast";
import { PartyReveal } from "./PartyReveal";
import { PartyShell } from "./PartyShell";

/** Every player's face and points, leader first. Scrolls sideways when full. */
function Scoreboard({
  state,
  playerId,
  faceOf,
}: {
  state: PartyStateDto;
  playerId: string;
  faceOf: (playerId: string) => string;
}) {
  return (
    <ul
      aria-label="Scores"
      className="scroll-thin flex flex-none [justify-content:safe_center] gap-1 overflow-x-auto px-3 lg:gap-3 keyboard-up:hidden"
    >
      {state.standings.map((s) => (
        <li key={s.playerId} className="max-w-[84px] min-w-[62px] flex-1 text-center lg:max-w-24">
          <Drawing src={faceOf(s.playerId)} className="mx-auto mb-px block h-14 w-14 stage-short:hidden" />
          <div
            className={`rounded-md border-[3px] border-ink px-0.5 pt-px pb-[3px] ${
              s.playerId === playerId ? "bg-sun" : "bg-paper"
            }`}
          >
            <span className="block text-[19px] font-extrabold leading-[1.1]">
              {s.score}
              <span className="sr-only-live"> {s.score === 1 ? "point" : "points"}, </span>
            </span>
            <span className="block truncate text-[13px] font-bold leading-[1.15]">{s.name}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

interface PartyRoundProps {
  state: PartyStateDto;
  playerId: string;
  onLeave: () => void;
}

/**
 * One in-flight party round.
 *
 * This component stays mounted for the whole game — the host advancing the
 * room just hands it a new `round` — but every bit of local state below (the
 * typed guess, the in-flight flag, the feedback line) describes one specific
 * round. So it is keyed by round number and React remounts it per round.
 * Otherwise "You got it!" from the round you just won hangs over the next,
 * unanswered question, and a guess that resolves after the host moved on
 * paints its feedback onto that new round instead of a dead component.
 */
export function PartyRound(props: PartyRoundProps) {
  return <RoundView key={props.state.round!.roundNumber} {...props} />;
}

const LOCKED_OUT = "Wrong. You’re locked out until the next clue.";

/** The clues, guessing and host controls for the round currently in play. */
function RoundView({ state, playerId, onLeave }: PartyRoundProps) {
  const round = state.round!;
  const [guess, setGuess] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  /** Your wrong guesses this round, kept so the character can hold them up. */
  const [misses, setMisses] = useState<WrongGuess[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const { host, faceOf } = partyCast(state);
  const info = useAnswerInfo(round.questionId);

  // Feedback is narrower than the round: it describes one guess against one
  // clue. Revealing the next clue clears every lockout server-side, so
  // "locked out until the next clue" would otherwise sit under a re-enabled
  // input. Adjusted during render rather than in an effect so the stale line
  // never paints. The typed guess survives — the host revealing a clue
  // shouldn't wipe what someone is mid-way through typing.
  const [feedbackClue, setFeedbackClue] = useState(round.clueIndex);
  if (feedbackClue !== round.clueIndex) {
    setFeedbackClue(round.clueIndex);
    setFeedback(null);
  }

  const resolved = round.status === "resolved";
  // Known here at once, and from the room's state a moment later. After a
  // reload only the room's state has it, and the guess itself is gone.
  const missedHere = misses.find((m) => m.clueIndex === round.clueIndex);
  const lockedOut = !resolved && (round.youLockedOut || missedHere !== undefined);
  const canGuess = !resolved && !lockedOut;
  const wrongGuesses =
    lockedOut && !missedHere ? [...misses, { clueIndex: round.clueIndex, guess: "" }] : misses;

  // The guess box is disabled while a guess is in flight and while you're
  // locked out, which drops focus. Put the caret back each time it reopens
  // (and when the round starts) so the next guess is just typing.
  const inputOpen = canGuess && !busy;
  useEffect(() => {
    if (inputOpen) focusForTyping(inputRef.current);
  }, [inputOpen]);

  async function guessNow() {
    if (busy || !guess.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const r = await submitPartyGuess(state.gameId, playerId, guess);
      setGuess("");
      if (r.wonRound) setFeedback("You got it!");
      else if (r.tooLate) setFeedback("So close. Someone beat you to it.");
      else if (r.correct) setFeedback("Correct!");
      else if (r.accepted) {
        setMisses((prev) => [...prev, { clueIndex: round.clueIndex, guess: guess.trim() }]);
        setFeedback(LOCKED_OUT);
      } else setFeedback("That guess didn’t count.");
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  // The host's button changes meaning in place: next clue, end the round, next
  // round. The second tap of a double tap would land on the new one, so taps
  // are ignored for a moment after each change.
  const changedAt = useRef(0);
  useEffect(() => {
    changedAt.current = performance.now();
  }, [round.clueIndex, resolved]);
  const settled = (action: () => Promise<void>) => () => {
    if (performance.now() - changedAt.current >= ENTER_ARM_DELAY_MS) void action();
  };

  async function hostReveal() {
    setBusy(true);
    try {
      await revealNextPartyClue(state.gameId, playerId, round.roundNumber, round.clueIndex);
    } finally {
      setBusy(false);
    }
  }

  async function hostNext() {
    setBusy(true);
    try {
      await startNextPartyRound(state.gameId, playerId);
    } finally {
      setBusy(false);
    }
  }

  const isLastRound = state.currentRound >= state.totalRounds;
  useEnterKey(hostNext, state.youAreHost && resolved && !busy);

  const lastClue = round.clueIndex >= round.clueCount - 1;

  return (
    <PartyShell
      title={`Round ${round.roundNumber} of ${state.totalRounds}`}
      compact
      aside={
        <>
          <span className="min-w-0">{round.category}</span>
          <TextButton onClick={onLeave}>Leave</TextButton>
        </>
      }
      footer={
        <>
          {!resolved && (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void guessNow();
              }}
            >
              <label htmlFor="party-guess" className="sr-only-live">
                Your guess
              </label>
              <input
                ref={inputRef}
                id="party-guess"
                className={`field h-14 min-w-0 flex-1 rounded-lg px-3.5 text-[19px] font-bold ${
                  lockedOut ? "!bg-ink text-center placeholder:!text-paper" : ""
                }`}
                value={guess}
                maxLength={120}
                placeholder={lockedOut ? "Locked out until the next clue" : `Tell the ${host}`}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                enterKeyHint="go"
                disabled={!canGuess || busy}
                onChange={(e) => setGuess(e.target.value)}
              />
              {!lockedOut && (
                <ComicButton
                  type="submit"
                  onTang
                  disabled={!canGuess || busy || !guess.trim()}
                  className="flex-none px-[18px] text-[20px]"
                >
                  Guess
                </ComicButton>
              )}
            </form>
          )}
          {feedback && !resolved && (
            // The lockout is already on screen, in the box and in the panel.
            <p
              role="status"
              className={feedback === LOCKED_OUT ? "sr-only-live" : "text-center text-[16px] font-bold"}
            >
              {feedback}
            </p>
          )}

          {state.youAreHost && !resolved && (
            <ComicButton tone="sun" onTang disabled={busy} onClick={settled(hostReveal)} className="keyboard-up:hidden">
              {lastClue
                ? "End the round"
                : `Next clue for everyone, worth ${clueValue(round.clueIndex + 1)}`}
            </ComicButton>
          )}
          {state.youAreHost && resolved && (
            <ComicButton
              onTang
              disabled={busy}
              onClick={settled(hostNext)}
              aria-keyshortcuts="Enter"
              className="min-h-[58px] text-[19px]"
            >
              {isLastRound ? "See who won" : "Next round"}
              <EnterHint />
            </ComicButton>
          )}
          {!state.youAreHost && resolved && (
            <p className="py-2 text-center text-[17px] font-bold">Waiting for the host to go on…</p>
          )}
        </>
      }
    >
      {resolved ? (
        // The panel, the picture's credit and the clues are taller than a
        // phone screen, and than many desktop windows, so this part scrolls.
        <main aria-label="The answer and the clues" tabIndex={0} className={`${SCROLLER} mt-2.5 min-h-0 flex-1`}>
          <div className="flex flex-col gap-3.5 px-4 pb-3 lg:mx-auto lg:grid lg:max-w-[1344px] lg:grid-cols-2 lg:items-start lg:gap-[22px] lg:px-8">
            <div className="flex min-w-0 flex-col gap-3">
              <PartyReveal
                host={host}
                round={round}
                winnerFace={round.winner ? faceOf(round.winner.playerId) : null}
                info={info}
              />
              <AnswerNotes info={info} />
            </div>
            <ClueRecap
              who={host}
              clues={[...round.revealedClues, ...round.unseenClues]}
              clueCount={round.clueCount}
              lastClueIndex={round.clueIndex}
              solvedClueIndex={round.youWon ? round.clueIndex : null}
              wrongGuesses={misses}
              showUnseen
            />
          </div>
        </main>
      ) : (
        <ClueStrip
          who={host}
          turn={round.roundNumber - 1}
          // The server withholds later clues until the round ends.
          clues={round.revealedClues}
          clueCount={round.clueCount}
          clueIndex={round.clueIndex}
          wrongGuesses={wrongGuesses}
          // A wrong guess costs a turn here, not points.
          penalty={0}
          reaction={lockedOut ? { guess: missedHere?.guess ?? "", near: false } : null}
          animate
        />
      )}
      <Scoreboard state={state} playerId={playerId} faceOf={faceOf} />
    </PartyShell>
  );
}
