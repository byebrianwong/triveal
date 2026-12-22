"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchPracticePuzzle, type PuzzleDto } from "@/app/actions";
import { entryFromRound, totals } from "@/lib/game/history";
import type { RoundState } from "@/lib/game/roundState";
import { Game, type GameConfig } from "./Game";
import { recordRound, useHistory } from "./historyStore";
import { PracticeResult } from "./PracticeResult";
import { ScoreChip, StageLoading } from "./chrome";

/**
 * Endless solo practice: random verified questions, one after another.
 * No streak. Every finished round goes into the play history, and the
 * session score comes from there, so it survives a reload.
 */
export function PracticeGame({
  onExit,
  onOpenHistory,
}: {
  onExit: () => void;
  /** Opens the review of past answers. Without it the score chip is plain. */
  onOpenHistory?: () => void;
}) {
  const [puzzle, setPuzzle] = useState<PuzzleDto | null>(null);
  const { session } = useHistory();
  const { points: sessionScore, played, solved } = totals(session);
  const seenRef = useRef<string[]>([]);
  // Recent categories (newest-last) so the server can space categories apart.
  const recentCategoriesRef = useRef<string[]>([]);

  const loadPuzzle = useCallback(() => {
    return fetchPracticePuzzle(seenRef.current, recentCategoriesRef.current).then((p) => {
      seenRef.current = [...seenRef.current, p.questionId].slice(-12);
      recentCategoriesRef.current = [...recentCategoriesRef.current, p.category].slice(-3);
      setPuzzle(p);
    });
  }, []);

  // Called from the "Next question" button (an event handler): clear the
  // current puzzle to show the loading stage, then fetch the next one.
  const loadNext = useCallback(() => {
    setPuzzle(null);
    loadPuzzle();
  }, [loadPuzzle]);

  // First load: state is only set inside the async continuation, so nothing
  // is set synchronously in the effect body.
  useEffect(() => {
    loadPuzzle();
  }, [loadPuzzle]);

  const onResolved = useCallback(
    (round: RoundState, answer: string) => {
      if (!puzzle) return;
      recordRound(
        entryFromRound({
          questionId: puzzle.questionId,
          mode: "practice",
          category: puzzle.category,
          clues: puzzle.clues,
          answer,
          round,
          playedAt: Date.now(),
        }),
      );
    },
    [puzzle],
  );

  if (!puzzle) return <StageLoading />;

  const config: GameConfig = {
    badge: <ScoreChip score={sessionScore} onClick={onOpenHistory} />,
    sublinePrefix: "Practice",
    onResolved,
    footerLink: { label: "← Back to today's daily", onClick: onExit },
    renderResult: (round, answer) => (
      <PracticeResult
        round={round}
        answer={answer}
        questionId={puzzle.questionId}
        sessionScore={sessionScore}
        played={played}
        solved={solved}
        onNext={loadNext}
        onExit={onExit}
        onReview={onOpenHistory}
      />
    ),
  };

  // key remounts Game with a fresh round for each new question.
  return <Game key={puzzle.questionId} puzzle={puzzle} config={config} />;
}
