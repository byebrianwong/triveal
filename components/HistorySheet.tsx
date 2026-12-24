"use client";

import { useEffect, useRef, useState } from "react";
import { CAST_IDS, cluePose, drawing, type CastId } from "@/lib/cast/cast";
import { hashString } from "@/lib/game/daily";
import { groupSessions, totals, type HistoryEntry, type Session } from "@/lib/game/history";
import { ClueList } from "./ClueRecap";
import { plural } from "./comic/Burst";
import { CLUE_BACKGROUNDS } from "./comic/CluePanel";
import { Drawing } from "./comic/Drawing";
import { BOX, SCROLLER, ComicButton } from "./comic/ui";
import { useHistory } from "./historyStore";

/**
 * "Back issues": every round this browser has saved, as comic covers. It
 * shows this session's running total, an all-time total, and the rounds
 * grouped by session. Opening a cover shows the clues the player reached and
 * any wrong guesses.
 *
 * It lays over the current screen instead of replacing it, so a practice
 * round in progress is still there when the sheet closes.
 */
export function HistorySheet({ onClose }: { onClose: () => void }) {
  const { entries, session } = useHistory();
  const [reading, setReading] = useState<HistoryEntry | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  /** The cover that was opened, to give focus back to. */
  const coverRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    // Put focus back where it was (the link that opened this) on close. Kept
    // from the first run, because React runs this twice in development and by
    // then the focus is on Close.
    if (!openerRef.current && document.activeElement instanceof HTMLElement) {
      openerRef.current = document.activeElement;
    }
    const opener = openerRef.current;
    closeRef.current?.focus();
    return () => opener?.focus();
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (reading) setReading(null);
      else onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, reading]);

  useEffect(() => {
    if (!reading) coverRef.current?.focus();
  }, [reading]);

  const sessions = groupSessions(entries);
  const current = totals(session);
  const allTime = totals(entries);
  // The newest group is "this session" only while it is still open.
  const openSessionStart = session[0]?.playedAt;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={reading ? "issue-title" : "history-title"}
      className="stage fixed inset-0 z-50"
    >
      <div className="flex h-full flex-col" inert={reading !== null}>
        <header className="mx-auto flex w-full max-w-5xl flex-none items-center justify-between px-4 pt-[9px] pb-2 lg:px-8 lg:pt-6 lg:pb-4">
          <h2 id="history-title" className="text-[34px] font-extrabold leading-[1.15] lg:text-[46px]">
            Back issues
          </h2>
          <ComicButton ref={closeRef} tone="paper" onClick={onClose} className="min-h-11 text-[16px]">
            Close
          </ComicButton>
        </header>

        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-5xl px-4 pb-6 lg:px-8">
            <div className="flex gap-2.5">
              <TotalCard label="This session" t={current} />
              <TotalCard label="All time" t={allTime} />
            </div>

            {sessions.length === 0 ? (
              <p className="mt-10 text-center text-[17px] font-bold">
                Nothing yet. Finish a question and it shows up here.
              </p>
            ) : (
              sessions.map((s) => (
                <SessionBlock
                  key={s.startedAt}
                  session={s}
                  isCurrent={s.startedAt === openSessionStart}
                  onRead={(entry, cover) => {
                    coverRef.current = cover;
                    setReading(entry);
                  }}
                />
              ))
            )}

            <p className="mt-[18px] text-center text-[14px] leading-[1.4]">
              Saved in this browser only. Clearing site data erases them.
            </p>
          </div>
        </div>
      </div>

      {reading && <OneIssue entry={reading} onBack={() => setReading(null)} />}
    </div>
  );
}

function TotalCard({ label, t }: { label: string; t: ReturnType<typeof totals> }) {
  return (
    <p className={`${BOX} dots-sun flex-1 px-2 pt-[9px] pb-[11px] text-center`}>
      <span className="block text-[15px] font-bold">{label}</span>
      <span className="block text-[30px] font-extrabold leading-[1.1]">
        {t.points} <span className="text-[16px]">{t.points === 1 ? "point" : "points"}</span>
      </span>
      <span className="text-[15px] font-bold">
        {t.solved} of {t.played} solved
      </span>
    </p>
  );
}

function sessionLabel(s: Session, isCurrent: boolean): string {
  if (isCurrent) return "This session";
  const d = new Date(s.startedAt);
  const day = d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return `${day}, ${time}`;
}

function SessionBlock({
  session,
  isCurrent,
  onRead,
}: {
  session: Session;
  isCurrent: boolean;
  onRead: (entry: HistoryEntry, cover: HTMLElement) => void;
}) {
  return (
    <section>
      <h3 className="mt-4 mb-2 flex items-baseline justify-between gap-3 text-[19px] font-extrabold leading-[1.2] lg:mt-6">
        {sessionLabel(session, isCurrent)}
        <span className="text-right text-[15px] font-bold">
          {plural(session.points, "point")}, {session.solved} of {session.played} solved
        </span>
      </h3>
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {/* Newest round first, so the one just played is at the top. */}
        {[...session.entries].reverse().map((e) => (
          <li key={`${e.questionId}-${e.playedAt}`}>
            <Cover entry={e} onRead={onRead} />
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * The character on a round's cover. Rounds from before there were characters
 * get one from the question, so it is the same every time.
 */
function coverStar(e: HistoryEntry): CastId {
  return e.host ?? CAST_IDS[hashString(e.questionId) % CAST_IDS.length];
}

/** Only the daily has a number. Any other question goes by its category. */
function issueLabel(e: HistoryEntry): string | null {
  if (e.mode !== "daily") return null;
  return e.dailyNumber != null ? `No. ${e.dailyNumber}` : "Daily";
}

function Cover({
  entry: e,
  onRead,
}: {
  entry: HistoryEntry;
  onRead: (entry: HistoryEntry, cover: HTMLElement) => void;
}) {
  const pose = cluePose(e.solvedClueIndex ?? 0, e.clueCount);
  const art = drawing(coverStar(e), e.won ? (`${pose + 1}` as "1") : "lost");
  const print =
    e.answer.length <= 11 ? "text-[19px]" : e.answer.length <= 22 ? "text-[17px]" : "text-[15px]";
  return (
    <button
      type="button"
      onClick={(event) => onRead(e, event.currentTarget)}
      className={`press ${BOX} flex h-full w-full flex-col overflow-hidden bg-paper text-left`}
    >
      <span className="flex justify-between gap-2 self-stretch bg-ink px-2 pt-1 pb-[5px] text-[14px] font-bold leading-[1.2] text-paper">
        {issueLabel(e) && <span className="whitespace-nowrap">{issueLabel(e)}</span>}
        <span className="truncate">{e.category}</span>
      </span>
      <span
        className={`relative block h-[136px] w-full flex-none overflow-hidden border-b-4 border-ink ${
          e.won ? CLUE_BACKGROUNDS[pose] : "dots-ash"
        }`}
      >
        <Drawing src={art} className="absolute bottom-0 left-1/2 -ml-[82px] h-[136px] w-[164px]" />
      </span>
      <span className="flex min-h-11 flex-1 items-center justify-between gap-2 self-stretch px-[9px] pt-[5px] pb-[7px] font-extrabold leading-[1.1]">
        <span className={`min-w-0 [overflow-wrap:anywhere] ${print}`}>{e.answer}</span>
        <span className="flex-none text-[20px]">{e.won ? `+${e.score}` : "0"}</span>
      </span>
    </button>
  );
}

function outcomeLine(e: HistoryEntry): string {
  const misses = e.wrongGuesses.length;
  const missText = misses > 0 ? `, ${misses} wrong ${misses === 1 ? "guess" : "guesses"}` : "";
  if (e.won) return `Solved on clue ${(e.solvedClueIndex ?? 0) + 1}${missText}`;
  return `Not solved, saw ${e.cluesSeen.length} of ${e.clueCount} clues${missText}`;
}

/** One past round: its clues, as far as the player got. */
function OneIssue({ entry: e, onBack }: { entry: HistoryEntry; onBack: () => void }) {
  return (
    <div className="stage absolute inset-0 flex flex-col">
      <header className="mx-auto flex w-full max-w-2xl flex-none items-center justify-between gap-3 px-4 pt-[9px] pb-2 lg:px-8 lg:pt-6 lg:pb-4">
        <div className="min-w-0">
          <p className="text-[15px] font-bold leading-[1.2]">
            {[issueLabel(e), e.category].filter(Boolean).join(", ")}
          </p>
          <h2 id="issue-title" className="text-[27px] font-extrabold leading-[1.15] [overflow-wrap:anywhere]">
            {e.answer}
          </h2>
        </div>
        <ComicButton tone="paper" autoFocus onClick={onBack} className="min-h-11 flex-none text-[16px]">
          Back
        </ComicButton>
      </header>
      <div role="region" aria-label="The clues" tabIndex={0} className={`${SCROLLER} min-h-0 flex-1`}>
        <div className="mx-auto w-full max-w-2xl px-4 pb-6 lg:px-8">
          <p className="mb-2 text-[19px] font-extrabold leading-[1.2]">{outcomeLine(e)}</p>
          <ClueList
            who={coverStar(e)}
            shown={e.cluesSeen}
            clueCount={e.clueCount}
            solvedClueIndex={e.solvedClueIndex}
            wrongGuesses={e.wrongGuesses}
          />
        </div>
      </div>
    </div>
  );
}
