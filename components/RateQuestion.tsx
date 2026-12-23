"use client";

import { useId, useRef, useState } from "react";
import { commentOnRating, rateQuestion } from "@/app/actions";
import { drawing, type CastId } from "@/lib/cast/cast";
import type { RoundState } from "@/lib/game/roundState";
import {
  DIFFICULTY_TAGS,
  TAG_INFO,
  parseTags,
  tagsForRating,
  tagsToOffer,
  toggleClue,
  toggleTag,
  type RatingTag,
  type RatingTags,
} from "@/lib/ratings/tags";
import { MAX_COMMENT_LENGTH, RATING_VALUES, type RatingMode, type RatingValue } from "@/lib/ratings/types";
import { RATING_LABEL } from "./RatingFace";
import { Drawing } from "./comic/Drawing";
import { BOX, ComicButton } from "./comic/ui";

/**
 * Two questions under a finished round: was it fun, and how hard was it? They
 * are separate because an easy question can be fun and a hard one can be dull.
 * The character's three faces answer the first.
 *
 * One tap on a face is a complete rating. The difficulty question appears after
 * it, along with quick options ("Boring clue", "Wrong fact"). The player can
 * pick several options, and one about a clue asks which clue. Every tap saves
 * on its own, so there is no submit button and leaving at any point loses
 * nothing.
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
    const found = all[questionId];
    // Parsed because the browser may remember options that were since renamed.
    return found ? { ...found, tags: parseTags(found.tags) } : null;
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

const FUN_QUESTION = "Was it fun?";
const DIFFICULTY_QUESTION = "How hard was it?";
const OPTIONS_PROMPT = "Anything else? Pick any that fit.";

/** The character's face for each rating, and the word under it. */
const FACE = {
  bad: ["f0", "Not fun"],
  okay: ["f1", "Okay"],
  good: ["f2", "Fun"],
} as const satisfies Record<RatingValue, readonly [string, string]>;

const CHIP = "press min-h-[38px] rounded-lg border-[3px] border-ink px-2.5 text-[15px] font-bold leading-[1.1]";
const chipTone = (on: boolean) => (on ? "bg-tang" : "bg-paper");
const PROMPT = "text-center text-[15.5px] font-bold leading-[1.25]";

export function RateQuestion({
  who,
  questionId,
  mode,
  round,
}: {
  who: CastId;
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
    <section className={`${BOX} dots-sun px-3 pt-3 pb-3.5`}>
      <h3 className="text-center text-[19px] font-extrabold leading-[1.2]">
        {choice ? `The ${who} has been told.` : FUN_QUESTION}
      </h3>
      <div className="mt-2 flex justify-center gap-3.5" role="group" aria-label={FUN_QUESTION}>
        {RATING_VALUES.map((value) => {
          const [face, word] = FACE[value];
          return (
            <button
              key={value}
              type="button"
              onClick={() => pick(value)}
              aria-label={RATING_LABEL[value]}
              aria-pressed={choice === value}
              className={`press h-24 w-[88px] overflow-hidden rounded-lg border-4 border-ink ${chipTone(choice === value)}`}
            >
              <Drawing src={drawing(who, face)} className="mx-auto mt-1 block h-[58px] w-[58px]" />
              <span className="block text-[16px] font-extrabold leading-[1.3]">{word}</span>
            </button>
          );
        })}
      </div>

      {choice && (
        <div className="mt-3 flex flex-col items-center gap-2.5">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
            <span className={PROMPT}>{DIFFICULTY_QUESTION}</span>
            <div className="flex gap-2" role="group" aria-label={DIFFICULTY_QUESTION}>
              {DIFFICULTY_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => changeTags(toggleTag(tags, tag, cluesSeen))}
                  aria-pressed={Boolean(tags[tag])}
                  className={`${CHIP} ${chipTone(Boolean(tags[tag]))}`}
                >
                  {TAG_INFO[tag].label}
                </button>
              ))}
            </div>
          </div>

          <p className={`mt-1 ${PROMPT}`}>{OPTIONS_PROMPT}</p>
          <div
            className="flex flex-wrap justify-center gap-2"
            role="group"
            aria-label={OPTIONS_PROMPT}
          >
            {offered.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => changeTags(toggleTag(tags, tag, cluesSeen))}
                aria-pressed={Boolean(tags[tag])}
                className={`${CHIP} ${chipTone(Boolean(tags[tag]))}`}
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
                className={`${CHIP} border-dashed bg-paper`}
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

          {noteSaved && <span className="text-[14.5px] font-bold">Note saved</span>}
        </div>
      )}

      {noteOpen && (
        <div className="mt-3 flex items-stretch gap-2">
          <label htmlFor={noteId} className="sr-only-live">
            Anything to add about this question?
          </label>
          {/* 16px or more, so iPhones don't zoom in on the field. */}
          <textarea
            id={noteId}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={MAX_COMMENT_LENGTH}
            placeholder="Optional: anything else we should know?"
            autoFocus
            className="field field-on-pale min-w-0 flex-1 rounded-lg px-2.5 py-1.5 text-[16px] font-medium leading-[1.3]"
          />
          <ComicButton onClick={sendNote} disabled={sendingNote || !ratingId || !note.trim()}>
            Send
          </ComicButton>
        </div>
      )}

      {failed && (
        <p className="mt-2 text-center text-[14px] font-bold">Couldn&rsquo;t save that just now.</p>
      )}
    </section>
  );
}

/** "Which clue was boring? 1 2 3". Lists only the clues the player saw. */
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
      <span className="text-[15px] font-bold">{question}</span>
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
              className={`${CHIP} min-w-[38px] tabular-nums ${chipTone(on)}`}
            >
              {clue}
            </button>
          );
        })}
      </div>
    </div>
  );
}
