"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchPracticePuzzle, type PuzzleDto } from "@/app/actions";
import { entryFromRound, totals } from "@/lib/game/history";
import type { RoundState } from "@/lib/game/roundState";
import type { HostVisit } from "@/lib/cast/session";
import { StageLoading } from "./chrome";
import { plural } from "./comic/Burst";
import { BOX } from "./comic/ui";
import { Game, type GameConfig } from "./Game";
import { recordRound, useHistory } from "./historyStore";
import { greeting, hostForQuestion } from "./hostStore";
import { ResultActions } from "./ResultActions";

/**
 * Endless solo practice: random verified questions, one after another.
 * No streak. Every finished round goes into the play history, and the
 * session score comes from there, so it survives a reload.
 */
export function PracticeGame({
  onExit,
  onEnterParty,
  onOpenHistory,
}: {
  onExit: () => void;
  onEnterParty: () => void;
  /** Opens the review of past answers. */
  onOpenHistory: () => void;
}) {
  // The character is chosen as each question opens. It stays the same through
  // a session, and changes if the player left this open and came back later.
  const [question, setQuestion] = useState<{ puzzle: PuzzleDto; visit: HostVisit } | null>(null);
  const puzzle = question?.puzzle;
  const who = question?.visit.who;
  const { session } = useHistory();
  const { points: sessionScore, played, solved } = totals(session);
  const seenRef = useRef<string[]>([]);
  // Recent categories (newest-last) so the server can space categories apart.
  const recentCategoriesRef = useRef<string[]>([]);

  const loadPuzzle = useCallback(() => {
    return fetchPracticePuzzle(seenRef.current, recentCategoriesRef.current).then((p) => {
      seenRef.current = [...seenRef.current, p.questionId].slice(-12);
      recentCategoriesRef.current = [...recentCategoriesRef.current, p.category].slice(-3);
      setQuestion({ puzzle: p, visit: hostForQuestion() });
    });
  }, []);

  // Called from the "Next question" button (an event handler): clear the
  // current puzzle to show the loading stage, then fetch the next one.
  const loadNext = useCallback(() => {
    setQuestion(null);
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
          host: who,
        }),
      );
    },
    [puzzle, who],
  );

  if (!question || !puzzle) return <StageLoading />;

  const config: GameConfig = {
    mode: "practice",
    who: question.visit.who,
    greeting: greeting(question.visit),
    issue: "Practice",
    badge: plural(sessionScore, "point"),
    onResolved,
    otherMode: { label: "Today’s comic", onClick: onExit },
    links: [
      { label: "Party", onClick: onEnterParty },
      { label: "Back issues", onClick: onOpenHistory },
    ],
    resultActions: () => (
      <ResultActions
        main={{ label: "Next question", onClick: loadNext }}
        other={{ label: "Today’s comic", onClick: onExit }}
        enter="main"
      />
    ),
    resultTotals: () => (
      <section className={`${BOX} px-3.5 py-3 text-center`}>
        <h3 className="text-[19px] font-extrabold leading-[1.2]">This session</h3>
        <p className="mt-0.5 text-[17px] font-bold">
          {plural(sessionScore, "point")}, {solved} of {played} solved
        </p>
      </section>
    ),
  };

  // key remounts Game with a fresh round for each new question.
  return <Game key={puzzle.questionId} puzzle={puzzle} config={config} />;
}
