"use client";

import { useEffect, useRef } from "react";
import { groupSessions, totals, type HistoryEntry, type Session } from "@/lib/game/history";
import { PastClue } from "./ClueStack";
import { useHistory } from "./historyStore";

/**
 * Full-screen review of every round this browser has saved: this session's
 * running total, an all-time total, and each round grouped by session with
 * its points. Opening a round shows the clues the player reached and any
 * wrong guesses.
 *
 * It lays over the current screen instead of replacing it, so a practice
 * round in progress is still there when the sheet closes.
 */
export function HistorySheet({ onClose }: { onClose: () => void }) {
  const { entries, session } = useHistory();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Put focus back where it was (the score chip or the review link) on close.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [onClose]);

  const sessions = groupSessions(entries);
  const current = totals(session);
  const allTime = totals(entries);
  // The newest group is "this session" only while it is still open.
  const openSessionStart = session[0]?.playedAt;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-title"
      className="stage fixed inset-0 z-50 flex flex-col"
    >
      <header className="flex flex-none items-center justify-between px-5 pt-4 pb-3 lg:mx-auto lg:w-full lg:max-w-2xl lg:px-0 lg:pt-8">
        <h2 id="history-title" className="text-[21px] font-semibold text-gold-lt lg:text-[28px]">
          Your answers
        </h2>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="rounded-full border border-purple-line px-3.5 py-1 text-[13px] font-medium text-lav-lt hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold lg:text-[15px]"
        >
          Close
        </button>
      </header>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 pb-8 lg:px-0">
        <div className="mx-auto w-full max-w-md lg:max-w-2xl">
          <div className="grid grid-cols-2 gap-3">
            <TotalCard label="This session" t={current} />
            <TotalCard label="All time" t={allTime} />
          </div>

          {sessions.length === 0 ? (
            <p className="mt-10 text-center text-sm text-lav lg:text-base">
              Nothing yet. Finish a question and it shows up here.
            </p>
          ) : (
            sessions.map((s) => (
              <SessionBlock key={s.startedAt} session={s} isCurrent={s.startedAt === openSessionStart} />
            ))
          )}

          <p className="mt-8 text-center text-xs text-lav lg:text-sm">
            Saved in this browser only. Clearing site data erases it.
          </p>
        </div>
      </div>
    </div>
  );
}

function TotalCard({ label, t }: { label: string; t: ReturnType<typeof totals> }) {
  return (
    <div className="rounded-2xl border border-purple-line bg-[#2c2456]/60 p-3.5 text-center lg:p-5">
      <div className="text-[11px] uppercase tracking-[2px] text-lav lg:text-[12.5px]">{label}</div>
      <div className="my-0.5 text-[26px] font-semibold text-gold-lt lg:text-[32px]">
        {t.points} <span className="text-[14px] font-medium text-lav-lt lg:text-[16px]">pts</span>
      </div>
      <div className="text-[12.5px] text-lav-lt lg:text-[14px]">
        {t.solved}/{t.played} solved
      </div>
    </div>
  );
}

function sessionLabel(s: Session, isCurrent: boolean): string {
  if (isCurrent) return "This session";
  const d = new Date(s.startedAt);
  const day = d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return `${day}, ${time}`;
}

function SessionBlock({ session, isCurrent }: { session: Session; isCurrent: boolean }) {
  return (
    <section className="mt-7 lg:mt-9">
      <h3 className="mb-2.5 flex items-baseline justify-between text-[10.5px] uppercase tracking-[2px] text-lav lg:text-[12.5px]">
        <span>{sessionLabel(session, isCurrent)}</span>
        <span className="normal-case tracking-normal text-lav-lt">
          <b className="text-gold-lt">{session.points} pts</b> · {session.solved}/{session.played} solved
        </span>
      </h3>
      <ol className="flex flex-col gap-2.5">
        {/* Newest round first, so the one just played is at the top. */}
        {[...session.entries].reverse().map((e) => (
          <li key={`${e.questionId}-${e.playedAt}`}>
            <EntryRow entry={e} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function outcomeLine(e: HistoryEntry): string {
  const misses = e.wrongGuesses.length;
  const missText = misses > 0 ? ` · ${misses} wrong ${misses === 1 ? "guess" : "guesses"}` : "";
  if (e.won) return `Solved on clue ${(e.solvedClueIndex ?? 0) + 1}${missText}`;
  return `Not solved · saw ${e.cluesSeen.length} of ${e.clueCount} clues${missText}`;
}

function EntryRow({ entry: e }: { entry: HistoryEntry }) {
  const modeLabel = e.mode === "daily" ? `Daily No. ${e.dailyNumber ?? ""}`.trim() : "Practice";
  return (
    <details className="group rounded-xl border border-purple-line bg-[#2c2456]/60">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-3.5 py-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold lg:px-5 lg:py-3.5 [&::-webkit-details-marker]:hidden">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold text-cream lg:text-[17px]">{e.answer}</div>
          <div className="truncate text-[11.5px] text-lav lg:text-[13px]">
            {modeLabel} · {e.category}
          </div>
          <div className="text-[11.5px] text-lav-lt lg:text-[13px]">{outcomeLine(e)}</div>
        </div>
        <div className="flex flex-none flex-col items-end">
          <span className={`text-[18px] font-semibold lg:text-[21px] ${e.won ? "text-gold-lt" : "text-lav"}`}>
            {e.won ? `+${e.score}` : "0"}
          </span>
          <span className="text-[10.5px] text-lav lg:text-[12px]">pts</span>
        </div>
        <span aria-hidden className="text-lav transition-transform group-open:rotate-90">
          ›
        </span>
      </summary>
      <div className="flex flex-col gap-2.5 px-3.5 pb-3.5 lg:px-5 lg:pb-5">
        {e.cluesSeen.map((text, i) => (
          <PastClue key={i} index={i} text={text} miss={e.wrongGuesses.find((g) => g.clueIndex === i)} />
        ))}
      </div>
    </details>
  );
}
