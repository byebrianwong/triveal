"use client";

import { useId, useRef, useState } from "react";
import { commentOnRating, rateQuestion } from "@/app/actions";
import type { RoundState } from "@/lib/game/roundState";
import {
  TAG_INFO,
  tagsForRating,
  tagsToOffer,
  toggleClue,
  toggleTag,
  type RatingTag,
  type RatingTags,
} from "@/lib/ratings/tags";
import { MAX_COMMENT_LENGTH, RATING_VALUES, type RatingMode, type RatingValue } from "@/lib/ratings/types";
import { RATING_COLOR, RATING_LABEL, RatingFace } from "./RatingFace";

/**
 * Three faces under a finished round: was that question bad, okay or good?
 *
 * One tap on a face is a complete rating. After it, quick options ask why
 * ("Too easy", "Wrong fact"), and an option about a clue asks which clue. The
 * player can pick several. Every tap saves on its own, so there is no submit
 * button and leaving at any point loses nothing.
 *
 * Changing your mind revises the rating you already sent rather than adding
 * another. What you chose is remembered locally, so re-opening a finished daily
 * shows your verdict instead of asking again.
 */

// Remembering the rating client-side is only about not re-asking (and not
// double-counting) the same finished round — the ratings themselves live
// server-side.
export const STORE_KEY = "triveal:ratings";
const REMEMBERED = 50;

interface RememberedRating {
  ratingId: string | null;
  rating: RatingValue;
  /** Missing on ratings remembered before the quick options existed. */
  tags?: RatingTags;
  noted?: boolean;
}

function readRemembered(questionId: string): RememberedRating | null {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const all = JSON.parse(raw) as Record<string, RememberedRating>;
    return all[questionId] ?? null;
  } catch {
    return null;
  }
}

/** Merges into what is already remembered, so saving options keeps `noted`. */
function remember(questionId: string, value: RememberedRating) {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, RememberedRating>) : {};
    all[questionId] = { ...all[questionId], ...value };
    const keys = Object.keys(all);
    // Insertion-ordered keys: drop the oldest so this can't grow forever.
    for (const stale of keys.slice(0, Math.max(0, keys.length - REMEMBERED))) delete all[stale];
    localStorage.setItem(STORE_KEY, JSON.stringify(all));
  } catch {
    // storage full/blocked — the rating still reached the server
  }
}

const OPTIONS_PROMPT: Record<RatingValue, string> = {
  bad: "What was wrong? Pick any that fit.",
  okay: "What would make it better? Pick any that fit.",
  good: "What did you like? Pick any that fit.",
};

const CHIP =
  "min-h-[34px] rounded-full border px-3 py-1 text-[12.5px] transition-colors lg:text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold";
const CHIP_ON = "border-gold-lt bg-gold/20 text-gold-lt";
const CHIP_OFF = "border-purple-line text-lav-lt hover:border-lav hover:text-cream";

export function RateQuestion({
  questionId,
  mode,
  round,
}: {
  questionId: string;
  mode: RatingMode;
  /** The finished round. How it went is stored alongside the rating. */
  round: RoundState;
}) {
  // Read at mount rather than in an effect. Safe from hydration mismatch
  // because a result panel only ever exists after a round resolves in the
  // browser — the server always renders the loading stage or a live round —
  // and each question mounts its own control, so there is nothing to re-read.
  const [prior] = useState(() =>
    typeof window === "undefined" ? null : readRemembered(questionId),
  );
  const [choice, setChoice] = useState<RatingValue | null>(prior?.rating ?? null);
  const [tags, setTags] = useState<RatingTags>(prior?.tags ?? {});
  const [ratingId, setRatingId] = useState<string | null>(prior?.ratingId ?? null);
  const [failed, setFailed] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");
  const [noteSaved, setNoteSaved] = useState(Boolean(prior?.noted));
  const [sendingNote, setSendingNote] = useState(false);
  const noteId = useId();

  // Saving state, kept in refs because the save loop outlives the render that
  // started it.
  const savedId = useRef(ratingId);
  const unsaved = useRef<{ rating: RatingValue; tags: RatingTags } | null>(null);
  const saving = useRef(false);

  const cluesSeen = round.clueIndex + 1;

  /**
   * Send the latest choices. Only one request runs at a time: taps made while
   * one is in flight are sent together when it returns. The first request
   * creates the rating, and the rest need its id to revise it instead of
   * adding another.
   */
  async function save(next: { rating: RatingValue; tags: RatingTags }) {
    unsaved.current = next;
    if (saving.current) return;
    saving.current = true;
    while (unsaved.current) {
      const sending = unsaved.current;
      unsaved.current = null;
      let id: string | null = null;
      try {
        const res = await rateQuestion({
          questionId,
          mode,
          ...sending,
          solved: round.status === "won",
          solvedClue: round.solvedClueIndex === null ? null : round.solvedClueIndex + 1,
          wrongGuesses: round.wrongGuesses.map((g) => g.guess),
          ...(savedId.current ? { ratingId: savedId.current } : {}),
        });
        id = res.ratingId;
      } catch {
        // Offline or a server error: reported below like any failed save.
      }
      setFailed(id === null);
      if (id) {
        savedId.current = id;
        setRatingId(id);
        remember(questionId, { ratingId: id, ...sending });
      }
    }
    saving.current = false;
  }

  function pick(rating: RatingValue) {
    // Tapping the same face again does nothing, unless the last save failed.
    if (rating === choice && !failed) return;
    const kept = tagsForRating(tags, rating);
    setChoice(rating);
    setTags(kept);
    void save({ rating, tags: kept });
  }

  function changeTags(next: RatingTags) {
    if (!choice) return;
    setTags(next);
    void save({ rating: choice, tags: next });
  }

  async function sendNote() {
    const text = note.trim();
    if (!text || !ratingId || !choice || sendingNote) return;
    setSendingNote(true);
    try {
      const ok = await commentOnRating(ratingId, text);
      setFailed(!ok);
      if (ok) {
        setNoteSaved(true);
        setNoteOpen(false);
        remember(questionId, { ratingId, rating: choice, noted: true });
      }
    } catch {
      setFailed(true);
    } finally {
      setSendingNote(false);
    }
  }

  const offered = choice
    ? tagsToOffer(choice, { cluesSeen, wrongGuesses: round.wrongGuesses.length })
    : [];
  // With one clue seen there is nothing to ask: toggleTag fills it in.
  const askAbout = cluesSeen > 1 ? offered.filter((t) => tags[t] && TAG_INFO[t].askClue) : [];

  return (
    <div className="mt-4 w-full rounded-2xl border border-purple-line/70 px-3 py-2.5 lg:py-3">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <span className="text-[11.5px] text-lav lg:text-[14px]">
          {choice ? "Thanks!" : "How was this question?"}
        </span>
        <div className="flex gap-1" role="group" aria-label="Rate this question">
          {RATING_VALUES.map((value) => {
            const on = choice === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => pick(value)}
                aria-label={RATING_LABEL[value]}
                aria-pressed={on}
                className={`rounded-full p-1.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold ${
                  on ? `${RATING_COLOR[value]} bg-[#3a3168]/70` : "text-lav-dim hover:text-cream"
                }`}
              >
                <RatingFace kind={value} />
              </button>
            );
          })}
        </div>
      </div>

      {choice && (
        <div className="mt-1.5 flex flex-col items-center gap-2.5 pb-1">
          <p className="text-[12.5px] text-cream lg:text-[14.5px]">{OPTIONS_PROMPT[choice]}</p>
          <div
            className="flex flex-wrap justify-center gap-1.5"
            role="group"
            aria-label={OPTIONS_PROMPT[choice]}
          >
            {offered.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => changeTags(toggleTag(tags, tag, cluesSeen))}
                aria-pressed={Boolean(tags[tag])}
                className={`${CHIP} ${tags[tag] ? CHIP_ON : CHIP_OFF}`}
              >
                {TAG_INFO[tag].label}
              </button>
            ))}
            {/* Shown before the first save returns, so the buttons beside it don't
                move as someone goes to tap them. Hidden if that save fails: there
                is no rating to attach a note to. */}
            {(ratingId || !failed) && !noteOpen && !noteSaved && (
              <button
                type="button"
                onClick={() => setNoteOpen(true)}
                className={`${CHIP} border-dashed ${CHIP_OFF}`}
              >
                Add a note
              </button>
            )}
          </div>

          {askAbout.map((tag) => (
            <CluePicker
              key={tag}
              tag={tag}
              cluesSeen={cluesSeen}
              picked={tags[tag] ?? []}
              onToggle={(clue) => changeTags(toggleClue(tags, tag, clue))}
            />
          ))}

          {noteSaved && <span className="text-[11.5px] text-lav-dim lg:text-[14px]">Note saved</span>}
        </div>
      )}

      {noteOpen && (
        <div className="mt-2 flex items-start gap-2">
          <label htmlFor={noteId} className="sr-only-live">
            Anything to add about this question?
          </label>
          <textarea
            id={noteId}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={MAX_COMMENT_LENGTH}
            placeholder="Optional: anything else we should know?"
            autoFocus
            className="field-dark min-h-[38px] flex-1 rounded-xl px-2.5 py-1.5 text-[12.5px] lg:text-[14.5px]"
          />
          <button
            type="button"
            onClick={sendNote}
            disabled={sendingNote || !ratingId || !note.trim()}
            className="btn-gold rounded-xl px-3 py-1.5 text-[12.5px] font-semibold lg:text-[14.5px]"
          >
            Send
          </button>
        </div>
      )}

      {failed && (
        <p className="mt-1.5 text-center text-[11px] text-lav-dim lg:text-[13px]">
          Couldn&rsquo;t save that just now.
        </p>
      )}
    </div>
  );
}

/** "Which clue gave it away? 1 2 3". Lists only the clues the player saw. */
function CluePicker({
  tag,
  cluesSeen,
  picked,
  onToggle,
}: {
  tag: RatingTag;
  cluesSeen: number;
  picked: number[];
  onToggle: (clue: number) => void;
}) {
  const question = TAG_INFO[tag].askClue;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5">
      <span className="text-[12.5px] text-lav-lt lg:text-[14px]">{question}</span>
      <div className="flex gap-1.5" role="group" aria-label={question}>
        {Array.from({ length: cluesSeen }, (_, i) => i + 1).map((clue) => {
          const on = picked.includes(clue);
          return (
            <button
              key={clue}
              type="button"
              onClick={() => onToggle(clue)}
              aria-label={`Clue ${clue}`}
              aria-pressed={on}
              className={`h-[34px] w-[34px] rounded-full border text-[13px] font-semibold tabular-nums transition-colors lg:text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold ${
                on ? CHIP_ON : CHIP_OFF
              }`}
            >
              {clue}
            </button>
          );
        })}
      </div>
    </div>
  );
}
