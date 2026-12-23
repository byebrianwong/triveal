/**
 * The review page: every question people have rated, worst first.
 *
 * Private by design — it shows answers, so anyone who could read it could
 * spoil upcoming dailies. In production it needs `?key=` matching
 * TRIVEAL_ADMIN_TOKEN, and without that variable set it simply doesn't exist
 * outside `pnpm dev`.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { RATING_COLOR, RATING_LABEL, RatingFace } from "@/components/RatingFace";
import { clueValue } from "@/lib/game/scoring";
import { adminAccessAllowed } from "@/lib/ratings/adminGate";
import { ratingsBackend } from "@/lib/ratings/store";
import { buildReview, type ReviewRow } from "@/lib/ratings/review";
import type { SummarySort, TagCount } from "@/lib/ratings/summary";
import { RATING_TAG_KEYS, TAG_INFO, isRatingTag, type RatingTag } from "@/lib/ratings/tags";
import { RATING_VALUES } from "@/lib/ratings/types";

export const metadata: Metadata = {
  title: "Question ratings · Triveal",
  robots: { index: false, follow: false },
};

const SORTS: { key: SummarySort; label: string }[] = [
  { key: "worst", label: "Worst first" },
  { key: "best", label: "Best first" },
  { key: "most", label: "Most rated" },
  { key: "recent", label: "Most recent" },
];

function requireAdmin(key: string | undefined): void {
  const allowed = adminAccessAllowed(
    key,
    process.env.TRIVEAL_ADMIN_TOKEN,
    process.env.NODE_ENV === "production",
  );
  if (!allowed) notFound();
}

function scoreColor(score: number): string {
  if (score >= 0.34) return "text-gold-lt";
  if (score <= -0.34) return "text-pink-lt";
  return "text-lav-lt";
}

const TAG_COLOR = {
  problem: "border-pink text-pink-lt",
  praise: "border-gold text-gold-lt",
  difficulty: "border-lav text-lav-lt",
} as const;

/** What to do about an option. For a difficulty, that depends on whether it was still fun. */
function whatToDo({ tag, notGood }: TagCount): string {
  const { fix, ifLiked } = TAG_INFO[tag];
  return ifLiked && notGood === 0 ? ifLiked : fix;
}

function TagPill({ tag, count }: { tag: RatingTag; count: number }) {
  const { kind, label } = TAG_INFO[tag];
  return (
    <span
      className={`inline-block flex-none rounded-full border px-2 py-0.5 text-[11.5px] ${TAG_COLOR[kind]}`}
    >
      {label}
      {count > 1 && <span className="tabular-nums"> ×{count}</span>}
    </span>
  );
}

function QuestionCard({ row }: { row: ReviewRow }) {
  const { summary } = row;
  const meta = [
    row.category,
    row.difficulty,
    `${summary.total} ${summary.total === 1 ? "rating" : "ratings"}`,
    `${summary.solved}/${summary.total} solved it`,
    `last ${summary.lastRatedAt.slice(0, 10)}`,
  ].filter(Boolean);

  return (
    <li className="rounded-2xl border border-purple-line bg-[#2c2456]/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[18px] font-semibold text-gold-lt">
            {row.answer ?? <span className="text-lav">Question no longer in the bank</span>}
          </h2>
          <p className="mt-0.5 text-[12px] text-lav">{meta.join(" · ")}</p>
          {!row.answer && (
            <p className="mt-0.5 font-mono text-[11px] text-lav-dim">{summary.questionId}</p>
          )}
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            {RATING_VALUES.map((value) => (
              <span
                key={value}
                title={RATING_LABEL[value]}
                className={`flex items-center gap-1 text-[13px] ${
                  summary.counts[value] > 0 ? RATING_COLOR[value] : "text-lav-dim"
                }`}
              >
                <RatingFace kind={value} size={20} />
                <span className="tabular-nums">{summary.counts[value]}</span>
                <span className="sr-only-live">{RATING_LABEL[value]}</span>
              </span>
            ))}
          </div>
          <div className={`w-16 text-right text-[19px] font-semibold ${scoreColor(summary.score)}`}>
            {summary.score > 0 ? "+" : ""}
            {summary.score.toFixed(2)}
          </div>
        </div>
      </div>

      {summary.tags.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1.5 border-t border-purple-line pt-3">
          {summary.tags.map((t) => (
            <li key={t.tag} className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px]">
              <TagPill tag={t.tag} count={t.count} />
              <span className="text-lav-lt">{whatToDo(t)}</span>
              {TAG_INFO[t.tag].kind === "difficulty" && row.difficulty && row.difficulty !== t.tag && (
                <span className="text-cream">We labelled it {row.difficulty}.</span>
              )}
              {t.tag === "answer-rejected" && summary.disputedGuesses.length > 0 && (
                <span className="text-cream">
                  Guessed: {summary.disputedGuesses.map((g) => `“${g}”`).join(", ")}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {(row.clues.length > 0 || row.decoys.length > 0) && (
        <div className="mt-3 border-t border-purple-line pt-3">
          <ol className="flex flex-col gap-1.5">
            {row.clues.map((clue, i) => (
              <li key={i} className="flex gap-2.5 text-[13px] leading-snug text-cream">
                <span className="w-14 flex-none pt-px text-right text-[11px] text-lav tabular-nums">
                  {i + 1} · {clueValue(i)} pts
                </span>
                <div>
                  {clue}
                  {summary.solvedOnClue[i + 1] > 0 && (
                    <span className="ml-2 text-[11.5px] text-lav">
                      {summary.solvedOnClue[i + 1]} solved here
                    </span>
                  )}
                  {summary.tags.some((t) => t.clues[i + 1]) && (
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {summary.tags
                        .filter((t) => t.clues[i + 1])
                        .map((t) => (
                          <TagPill key={t.tag} tag={t.tag} count={t.clues[i + 1]} />
                        ))}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>

          {row.decoys.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <span className="w-14 flex-none text-right text-[11px] uppercase tracking-[1px] text-lav-dim">
                decoys
              </span>
              {row.decoys.map((decoy, i) => (
                <span
                  key={i}
                  className={`rounded-full border px-2 py-0.5 text-[11.5px] ${
                    decoy.eliminatedByClue === null
                      ? "border-pink text-pink-lt"
                      : "border-purple-line text-lav-lt"
                  }`}
                >
                  {decoy.text}{" "}
                  <span className={decoy.eliminatedByClue === null ? "" : "text-lav"}>
                    {decoy.eliminatedByClue === null
                      ? "· never ruled out"
                      : `· out at clue ${decoy.eliminatedByClue}`}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {summary.comments.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2 border-t border-purple-line pt-3">
          {summary.comments.map((c, i) => (
            <li key={i} className="text-[13px] text-cream">
              <span className={RATING_COLOR[c.rating]}>&ldquo;{c.text}&rdquo;</span>{" "}
              <span className="text-[11.5px] text-lav">
                — {c.rating}, {c.mode}, {c.createdAt.slice(0, 10)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export default async function RatingsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const key = typeof params.key === "string" ? params.key : undefined;
  requireAdmin(key);

  // Ratings are live data; never serve a prerendered snapshot of them.
  await connection();

  const sort = (SORTS.find((s) => s.key === params.sort)?.key ?? "worst") as SummarySort;
  const tag = isRatingTag(params.tag) ? params.tag : undefined;
  const { rows, totals } = await buildReview(sort, tag);
  const backend = ratingsBackend();

  const href = (nextSort: SummarySort, nextTag: RatingTag | undefined) => {
    const q = new URLSearchParams();
    if (key) q.set("key", key);
    q.set("sort", nextSort);
    if (nextTag) q.set("tag", nextTag);
    return `/ratings?${q.toString()}`;
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-8">
      <h1 className="text-[26px] font-semibold text-gold-lt">Question ratings</h1>
      <p className="mt-1 text-[13px] text-lav">
        {totals.ratings} {totals.ratings === 1 ? "rating" : "ratings"} across {totals.questions}{" "}
        {totals.questions === 1 ? "question" : "questions"} · {totals.comments}{" "}
        {totals.comments === 1 ? "note" : "notes"} ·{" "}
        {backend === "supabase" ? (
          "stored in Supabase"
        ) : (
          <span className="text-[#ffd9a8]">
            stored in a local file — set SUPABASE_SERVICE_ROLE_KEY to keep these
          </span>
        )}
      </p>

      <nav className="mt-4 flex flex-wrap gap-2" aria-label="Sort ratings">
        {SORTS.map((s) => (
          <a
            key={s.key}
            href={href(s.key, tag)}
            aria-current={s.key === sort ? "true" : undefined}
            className={`rounded-full border px-3 py-1 text-[12.5px] ${
              s.key === sort
                ? "border-gold-lt text-gold-lt"
                : "border-purple-line text-lav hover:text-cream"
            }`}
          >
            {s.label}
          </a>
        ))}
      </nav>

      {Object.keys(totals.tags).length > 0 && (
        <nav className="mt-2.5 flex flex-wrap gap-2" aria-label="Show one kind of feedback">
          {RATING_TAG_KEYS.filter((t) => totals.tags[t]).map((t) => (
            <a
              key={t}
              // Following the active one again clears the filter.
              href={href(sort, t === tag ? undefined : t)}
              aria-current={t === tag ? "true" : undefined}
              className={`rounded-full border px-3 py-1 text-[12.5px] ${
                t === tag
                  ? TAG_COLOR[TAG_INFO[t].kind]
                  : "border-purple-line text-lav hover:text-cream"
              }`}
            >
              {TAG_INFO[t].label} <span className="tabular-nums">{totals.tags[t]}</span>
            </a>
          ))}
        </nav>
      )}

      {rows.length === 0 ? (
        <p className="mt-8 text-[14px] text-lav">
          {tag
            ? `No question has been marked “${TAG_INFO[tag].label}” yet.`
            : "No ratings yet. They appear here as soon as someone rates a question at the end of a round."}
        </p>
      ) : (
        <ul className="mt-5 flex flex-col gap-3">
          {rows.map((row) => (
            <QuestionCard key={row.summary.questionId} row={row} />
          ))}
        </ul>
      )}
    </main>
  );
}
