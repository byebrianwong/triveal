"use client";

import { useEffect, useRef, useState } from "react";
import {
  revealNextPartyClue,
  startNextPartyRound,
  submitPartyGuess,
  type PartyStateDto,
} from "@/app/party-actions";
import { clueValue } from "@/lib/game/scoring";
import { AnswerInfo } from "./AnswerInfo";
import { ScrollScreen } from "./chrome";
import { EnterHint, focusForTyping, useEnterKey } from "./keyboard";

/** Live scoreboard, sorted, with the current player highlighted. */
function Scoreboard({ state, playerId }: { state: PartyStateDto; playerId: string }) {
  return (
    <ol className="flex flex-col gap-1">
      {state.standings.map((s) => (
        <li
          key={s.playerId}
          className={`flex items-center justify-between rounded-md px-3 py-1.5 text-sm ${
            s.playerId === playerId ? "bg-[#3a2e6e]/70 text-cream" : "text-lav"
          }`}
        >
          <span>
            {s.rank}. {s.name}
          </span>
          <span className="font-semibold text-gold-lt">{s.score}</span>
        </li>
      ))}
    </ol>
  );
}

/** One clue in a party round, led by the points it is worth. */
function PartyClue({ index, text, live = false }: { index: number; text: string; live?: boolean }) {
  return (
    <li className={`rounded-lg px-4 py-3 text-cream ${live ? "clue-live" : "clue-past"}`}>
      <span className="mr-2 text-xs font-bold text-gold-lt">{clueValue(index)}</span>
      {text}
    </li>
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
 * Otherwise "🎉 You got it!" from the round you just won hangs over the next,
 * unanswered question, and a guess that resolves after the host moved on
 * paints its feedback onto that new round instead of a dead component.
 */
export function PartyRound(props: PartyRoundProps) {
  return <RoundView key={props.state.round!.roundNumber} {...props} />;
}

/** Clue ladder, guessing and host controls for the round currently in play. */
function RoundView({ state, playerId, onLeave }: PartyRoundProps) {
  const round = state.round!;
  const [guess, setGuess] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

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
  const canGuess = !resolved && !round.youLockedOut;
  const clueWorth = clueValue(round.clueIndex);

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
      if (r.wonRound) setFeedback("🎉 You got it!");
      else if (r.tooLate) setFeedback("So close — someone beat you to it.");
      else if (r.correct) setFeedback("Correct!");
      else if (r.accepted) setFeedback("Not it — locked out until the next clue.");
      else setFeedback("Guess not accepted.");
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function hostReveal() {
    setBusy(true);
    try {
      await revealNextPartyClue(state.gameId, playerId);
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

  return (
    // Three clues, the answer picture and the scoreboard are taller than a
    // phone screen, and than many desktop windows, so the round scrolls.
    <ScrollScreen className="flex max-w-md flex-col gap-4 px-5 py-6">
      <div className="flex items-center justify-between text-sm text-lav">
        <span>
          Round {round.roundNumber} / {state.totalRounds}
        </span>
        <span className="pill-gold rounded-full px-3 py-1 font-semibold">
          {round.category} · worth {clueWorth}
        </span>
      </div>

      {/* Clue ladder. The server withholds later clues until the round ends. */}
      <ol className="flex flex-col gap-2">
        {round.revealedClues.map((text, i) => (
          <PartyClue key={i} index={i} text={text} live={i === round.clueIndex && !resolved} />
        ))}
      </ol>

      {resolved ? (
        <div className="rounded-lg bg-[#241f4d]/70 px-4 py-3 text-center">
          {round.winner ? (
            <p className="text-cream">
              <span className="font-bold text-gold">{round.winner.name}</span> won this round!
            </p>
          ) : (
            <p className="text-lav">Nobody got it.</p>
          )}
          {round.answer && (
            <>
              <p className="mt-1 text-sm text-lav">
                Answer: <span className="font-semibold text-cream">{round.answer}</span>
              </p>
              {round.questionId && <AnswerInfo questionId={round.questionId} />}
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void guessNow();
            }}
          >
            <input
              ref={inputRef}
              className="field-dark flex-1 rounded-lg px-3 py-2 text-base text-cream disabled:opacity-60"
              value={guess}
              maxLength={120}
              placeholder={canGuess ? "Your guess…" : "Locked out — wait for the next clue"}
              disabled={!canGuess || busy}
              onChange={(e) => setGuess(e.target.value)}
            />
            <button
              type="submit"
              className="btn-gold rounded-lg px-4 font-bold disabled:cursor-not-allowed"
              disabled={!canGuess || busy || !guess.trim()}
            >
              Guess
            </button>
          </form>
          {feedback && <p className="text-center text-sm text-lav">{feedback}</p>}
        </div>
      )}

      {/* Host controls */}
      {state.youAreHost && (
        <div className="flex gap-2">
          {!resolved && round.clueIndex < round.clueCount - 1 && (
            <button
              type="button"
              className="flex-1 rounded-full border border-gold/60 py-2 text-sm font-semibold text-gold-lt disabled:opacity-50"
              disabled={busy}
              onClick={hostReveal}
            >
              Reveal next clue
            </button>
          )}
          {!resolved && round.clueIndex >= round.clueCount - 1 && (
            <button
              type="button"
              className="flex-1 rounded-full border border-gold/60 py-2 text-sm font-semibold text-gold-lt disabled:opacity-50"
              disabled={busy}
              onClick={hostReveal}
            >
              End round (no winner)
            </button>
          )}
          {resolved && (
            <button
              type="button"
              className="btn-gold flex-1 rounded-full py-2 text-sm font-bold disabled:opacity-50"
              disabled={busy}
              onClick={hostNext}
              aria-keyshortcuts="Enter"
            >
              {isLastRound ? "See final results" : "Next round"}
              <EnterHint />
            </button>
          )}
        </div>
      )}
      {!state.youAreHost && resolved && (
        <p className="text-center text-sm text-lav">Waiting for the host to continue…</p>
      )}

      {/* Below the host's button, so "Next round" stays next to the answer. */}
      {resolved && round.unseenClues.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-lav-dim">
            Clues you didn&rsquo;t get to
          </h3>
          <ol className="flex flex-col gap-2">
            {round.unseenClues.map((text, i) => (
              <PartyClue key={i} index={round.revealedClues.length + i} text={text} />
            ))}
          </ol>
        </section>
      )}

      <div className="mt-2 border-t border-[#362f63] pt-3">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-lav-dim">Scores</p>
        <Scoreboard state={state} playerId={playerId} />
      </div>

      <button type="button" className="text-center text-xs text-lav underline" onClick={onLeave}>
        Leave game
      </button>
    </ScrollScreen>
  );
}
