"use client";

import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { checkGuess, revealAnswer, type PuzzleDto } from "@/app/actions";
import { POSES, drawing, type CastId } from "@/lib/cast/cast";
import {
  applyMatch,
  giveUp as giveUpRound,
  initialRoundState,
  revealNextClue,
  type RoundState,
} from "@/lib/game/roundState";
import { currentNetValue } from "@/lib/game/scoring";
import type { RatingMode } from "@/lib/ratings/types";
import { plural } from "./comic/Burst";
import { ClueStrip, type Reaction } from "./comic/ClueStrip";
import { ComicButton, FOOTER, TextButton } from "./comic/ui";
import { useIsWide } from "./comic/useIsWide";
import { noteMove } from "./hostStore";
import { useHistory } from "./historyStore";
import { focusForTyping } from "./keyboard";
import { ResultScreen, type GameLink } from "./ResultScreen";

/**
 * A single playable round, drawn as a comic. Mode-specific parts (the badge,
 * the buttons and totals on the result, persistence) come in through
 * `config`, so daily and practice share all the guess/reveal/scoring
 * mechanics.
 *
 * Remount with a fresh `key` (e.g. the question id) to start a new round.
 */
export interface GameConfig {
  mode: RatingMode;
  /** The character hosting this visit. */
  who: CastId;
  /** Said on the first clue when a new character takes over. */
  greeting?: string;
  /** The daily's number, e.g. "No. 32". Other questions show only their category. */
  issue?: string;
  /** Top right: the streak on the daily, points in endless play. */
  badge?: string;
  /** Restored in-progress or finished round (daily resume). */
  restoredRound?: RoundState | null;
  onRoundChange?: (round: RoundState) => void;
  /** Called once when a round finishes (not for a restored finished round). */
  onResolved?: (round: RoundState, answer: string) => void;
  /** The other single-player mode: endless play on the daily, the daily in endless play. */
  otherMode: GameLink;
  /** Links to the party and the past answers. */
  links: GameLink[];
  /** The main buttons on the result. */
  resultActions: (round: RoundState) => React.ReactNode;
  /** The player's totals on the result. */
  resultTotals?: (round: RoundState) => React.ReactNode;
}

export function Game({ puzzle, config }: { puzzle: PuzzleDto; config: GameConfig }) {
  const { who } = config;
  const [round, setRound] = useState<RoundState>(config.restoredRound ?? initialRoundState());
  const [guess, setGuess] = useState("");
  const [busy, setBusy] = useState(false);
  const [reaction, setReaction] = useState<Reaction | null>(null);
  // Nothing slides in until the player does something, so a round reopened
  // after a reload is simply there.
  const [moved, setMoved] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const resolvedRef = useRef(false);
  const initRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wide = useIsWide();
  // Rounds finished before this one, so each question gets different captions.
  const { entries } = useHistory();
  const [turn] = useState(entries.length);

  // Fetched now, so a new clue or the answer never waits for its drawing.
  for (const pose of POSES) preload(drawing(who, pose), { as: "image" });

  // Restored finished round (daily resume): reveal the answer, but don't
  // re-record stats — they were folded in when it first finished.
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    if (round.status !== "playing") {
      resolvedRef.current = true;
      revealAnswer(puzzle.questionId).then((r) => setAnswer(r.answer));
    }
  }, [puzzle.questionId, round.status]);

  // Every new clue (the first, a wrong guess, a skip) puts the caret back in
  // the answer box, so a keyboard player never has to click into it. The
  // submit button or "Next clue" would otherwise keep focus after a click.
  const playing = round.status === "playing";
  useEffect(() => {
    if (playing) focusForTyping(inputRef.current);
  }, [playing, round.clueIndex]);

  function commit(next: RoundState) {
    setRound(next);
    setMoved(true);
    noteMove();
    config.onRoundChange?.(next);
  }

  async function finish(next: RoundState) {
    const res = await revealAnswer(puzzle.questionId);
    setAnswer(res.answer);
    if (!resolvedRef.current) {
      resolvedRef.current = true;
      config.onResolved?.(next, res.answer);
    }
    setAnnounce(
      next.status === "won"
        ? `Correct! The answer was ${res.answer}. You scored ${plural(next.score, "point")}.`
        : `Round over. The answer was ${res.answer}.`,
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || round.status !== "playing" || !guess.trim()) return;
    setBusy(true);
    try {
      const verdict = await checkGuess(puzzle.questionId, guess);
      const { state: next } = applyMatch(round, puzzle.clueCount, verdict, guess);
      commit(next);
      setGuess("");
      if (next.status === "playing") {
        setReaction({ guess: guess.trim(), near: verdict.kind === "decoy" });
        setAnnounce(`Wrong guess. Clue ${next.clueIndex + 1}: ${puzzle.clues[next.clueIndex]}`);
      } else {
        await finish(next);
      }
    } finally {
      setBusy(false);
    }
  }

  function onRevealNext() {
    if (round.status !== "playing") return;
    const next = revealNextClue(round, puzzle.clueCount);
    commit(next);
    setReaction(null);
    setAnnounce(`Clue ${next.clueIndex + 1}: ${puzzle.clues[next.clueIndex]}`);
  }

  async function onGiveUp() {
    if (round.status !== "playing") return;
    const next = giveUpRound(round);
    commit(next);
    await finish(next);
  }

  const misses = round.wrongGuesses.length;
  const onLastClue = round.clueIndex >= puzzle.clueCount - 1;
  const links = [config.otherMode, ...config.links].map((link) => (
    <TextButton key={link.label} onTang={!wide} onClick={link.onClick}>
      {link.label}
    </TextButton>
  ));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p aria-live="polite" className="sr-only-live">
        {announce}
      </p>

      {/* While a phone keyboard is up there is only room for the clue and the
          answer box, so the header, the small panels and the buttons under the
          box hide until it closes (keyboard-up:). */}
      <header className="flex flex-none items-center gap-3 px-4 pt-[9px] lg:mx-auto lg:w-full lg:max-w-[1344px] lg:gap-5 lg:px-8 lg:pt-3.5 lg:pb-2.5 keyboard-up:hidden">
        <h1 className="text-[34px] font-extrabold leading-[1.15] lg:text-[46px] lg:leading-[1.1]">Triveal</h1>
        <p className="text-[14px] font-bold leading-[1.2] lg:text-[18px]">
          {config.issue && (
            <>
              {config.issue}
              <br className="lg:hidden" />
              <span className="hidden lg:inline">, </span>
            </>
          )}
          {puzzle.category}
        </p>
        {wide && (
          <nav aria-label="Other modes" className="ml-auto flex gap-3.5">
            {links}
          </nav>
        )}
        {config.badge && (
          <p className="ml-auto text-right text-[16px] font-bold leading-[1.2] lg:ml-0 lg:rounded-lg lg:border-4 lg:border-ink lg:bg-sun lg:px-3.5 lg:pt-1.5 lg:pb-[7px] lg:text-[17px] lg:font-extrabold">
            {config.badge}
          </p>
        )}
      </header>

      {playing ? (
        <>
          <ClueStrip
            who={who}
            turn={turn}
            clues={puzzle.clues}
            clueCount={puzzle.clueCount}
            clueIndex={round.clueIndex}
            wrongGuesses={round.wrongGuesses}
            penalty={misses}
            reaction={reaction}
            greeting={config.greeting}
            animate={moved}
          />

          <footer className={`${FOOTER} pb-1 lg:flex-[1_0_auto] lg:px-0 lg:py-5 keyboard-up:pb-3`}>
            <div className="lg:mx-auto lg:flex lg:w-full lg:max-w-[1344px] lg:gap-3 lg:px-8">
              <form onSubmit={onSubmit} className="flex gap-2 lg:flex-1 lg:gap-2.5">
                <label htmlFor="guess" className="sr-only-live">
                  Your answer
                </label>
                <input
                  ref={inputRef}
                  id="guess"
                  type="text"
                  value={guess}
                  onChange={(e) => setGuess(e.target.value)}
                  placeholder={`Tell the ${who}`}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  maxLength={80}
                  className="field h-14 min-w-0 flex-1 rounded-lg px-3.5 text-[19px] font-bold lg:h-[62px]"
                />
                <ComicButton
                  type="submit"
                  onTang
                  disabled={busy || !guess.trim()}
                  className="flex-none px-[18px] text-[20px]"
                >
                  Guess
                </ComicButton>
              </form>
              <div className="mt-2.5 flex gap-2 lg:mt-0 lg:gap-2.5 keyboard-up:hidden">
                {!onLastClue && (
                  <ComicButton
                    tone="sun"
                    onTang
                    onClick={onRevealNext}
                    className="flex-1 lg:flex-none lg:px-5 lg:text-[18px]"
                  >
                    Next clue, worth {currentNetValue(round.clueIndex + 1, misses)}
                  </ComicButton>
                )}
                <ComicButton
                  tone="paper"
                  onTang
                  onClick={onGiveUp}
                  className={`min-w-[104px] lg:px-5 lg:text-[18px] ${onLastClue ? "flex-1 lg:flex-none" : "flex-none"}`}
                >
                  Give up
                </ComicButton>
              </div>
              {!wide && (
                <nav
                  aria-label="Other modes"
                  className="mt-1 flex justify-center gap-[18px] keyboard-up:hidden"
                >
                  {links}
                </nav>
              )}
            </div>
          </footer>
        </>
      ) : answer ? (
        <ResultScreen
          who={who}
          round={round}
          answer={answer}
          questionId={puzzle.questionId}
          mode={config.mode}
          clues={puzzle.clues}
          clueCount={puzzle.clueCount}
          actions={config.resultActions(round)}
          links={config.links}
          animate={moved}
        >
          {config.resultTotals?.(round)}
        </ResultScreen>
      ) : (
        <div className="flex flex-1 items-center justify-center text-[18px] font-bold">Checking…</div>
      )}
    </div>
  );
}
