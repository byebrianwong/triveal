"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchDailyPuzzle, type DailyPuzzleDto } from "@/app/actions";
import { isCastId, type CastId } from "@/lib/cast/cast";
import { localDateString } from "@/lib/game/daily";
import { entryFromRound } from "@/lib/game/history";
import type { RoundState } from "@/lib/game/roundState";
import { applyResult, initialStats, type PlayerStats } from "@/lib/game/stats";
import { StageLoading } from "./chrome";
import { DailyStats } from "./DailyStats";
import { Game, type GameConfig } from "./Game";
import { recordRound } from "./historyStore";
import { greeting, hostForQuestion } from "./hostStore";
import { ResultActions } from "./ResultActions";
import { ShareComic } from "./ShareComic";

// Exported so stories can load a saved round and stats the same way a
// returning player's browser would.
export const ROUND_KEY = (date: string) => `triveal:round:${date}`;
export const STATS_KEY = "triveal:stats";

// Keys before the Cluedown → Triveal rename. Read once as a fallback so the
// rename doesn't wipe an existing player's streak or their in-progress round;
// whatever is found is rewritten under the new key and the old one dropped.
const LEGACY_ROUND_KEY = (date: string) => `cluedown:round:${date}`;
const LEGACY_STATS_KEY = "cluedown:stats";

function loadJson<T>(key: string, legacyKey?: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
    if (!legacyKey) return null;
    const legacy = localStorage.getItem(legacyKey);
    if (!legacy) return null;
    localStorage.setItem(key, legacy);
    localStorage.removeItem(legacyKey);
    return JSON.parse(legacy) as T;
  } catch {
    return null;
  }
}

/** Today's round as saved, with the character who hosted it. */
type SavedRound = RoundState & { host?: CastId };

/**
 * Who hosts today's question. A finished round keeps the character that was
 * there, since the result is a record of it. An unfinished one goes by the
 * visit, so someone else may be filling in when the player comes back.
 */
function hostForDaily(saved: SavedRound | null): { who: CastId; greeting?: string } {
  if (saved && saved.status !== "playing" && isCastId(saved.host)) return { who: saved.host };
  const visit = hostForQuestion();
  return { who: visit.who, greeting: greeting(visit) };
}

function streakBadge(streak: number, finished: boolean): string | undefined {
  if (streak > 0) return `${streak} day streak`;
  return finished ? "New streak tomorrow" : undefined;
}

function saveJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full/blocked — play proceeds without persistence
  }
}

export function DailyGame({
  onEnterPractice,
  onEnterParty,
  onOpenHistory,
}: {
  onEnterPractice: () => void;
  onEnterParty: () => void;
  /** Opens the review of past answers. */
  onOpenHistory: () => void;
}) {
  const [puzzle, setPuzzle] = useState<DailyPuzzleDto | null>(null);
  const [stats, setStats] = useState<PlayerStats>(initialStats());
  const [restored, setRestored] = useState<SavedRound | null | undefined>(undefined);
  const [host, setHost] = useState<ReturnType<typeof hostForDaily> | null>(null);
  const [finished, setFinished] = useState(false);
  const [sharing, setSharing] = useState<RoundState | null>(null);
  const dateRef = useRef(localDateString());

  useEffect(() => {
    const dateStr = dateRef.current;
    // Load persisted state and the puzzle together, applying them once the
    // fetch resolves. The view gates on all three being there, so a single post-fetch update renders the ready stage in one pass.
    fetchDailyPuzzle(dateStr).then((p) => {
      setStats(loadJson<PlayerStats>(STATS_KEY, LEGACY_STATS_KEY) ?? initialStats());
      const saved = loadJson<SavedRound>(ROUND_KEY(dateStr), LEGACY_ROUND_KEY(dateStr));
      setRestored(saved);
      setFinished(saved !== null && saved.status !== "playing");
      setHost(hostForDaily(saved));
      setPuzzle(p);
    });
  }, []);

  const who = host?.who;
  const onRoundChange = useCallback(
    (round: RoundState) => {
      saveJson(ROUND_KEY(dateRef.current), { ...round, host: who } satisfies SavedRound);
    },
    [who],
  );

  const onResolved = useCallback(
    (round: RoundState, answer: string) => {
      setFinished(true);
      setStats((prev) => {
        const next = applyResult(prev, dateRef.current, round);
        saveJson(STATS_KEY, next);
        return next;
      });
      if (puzzle) {
        recordRound(
          entryFromRound({
            questionId: puzzle.questionId,
            mode: "daily",
            category: puzzle.category,
            clues: puzzle.clues,
            answer,
            round,
            playedAt: Date.now(),
            dailyNumber: puzzle.dailyNumber,
            host: who,
          }),
        );
      }
    },
    [puzzle, who],
  );

  if (!puzzle || restored === undefined || !host) return <StageLoading />;

  const config: GameConfig = {
    mode: "daily",
    who: host.who,
    greeting: host.greeting,
    issue: `No. ${puzzle.dailyNumber}`,
    badge: streakBadge(stats.currentStreak, finished),
    restoredRound: restored,
    onRoundChange,
    onResolved,
    otherMode: { label: "Practice", onClick: onEnterPractice },
    links: [
      { label: "Party", onClick: onEnterParty },
      { label: "Back issues", onClick: onOpenHistory },
    ],
    resultActions: (round) => (
      <ResultActions
        main={{ label: "Share your comic", onClick: () => setSharing(round) }}
        other={{ label: "Practice", onClick: onEnterPractice }}
        enter="other"
      />
    ),
    resultTotals: (round) => (
      <DailyStats stats={stats} round={round} clueCount={puzzle.clueCount} />
    ),
  };

  return (
    <>
      <Game puzzle={puzzle} config={config} />
      {sharing && (
        <ShareComic
          who={host.who}
          dailyNumber={puzzle.dailyNumber}
          round={sharing}
          clueCount={puzzle.clueCount}
          streak={stats.currentStreak}
          onClose={() => setSharing(null)}
        />
      )}
    </>
  );
}
