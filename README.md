# Triveal

[![CI](https://github.com/byebrianwong/triveal/actions/workflows/ci.yml/badge.svg)](https://github.com/byebrianwong/triveal/actions/workflows/ci.yml)

A trivia game of counting-down clues. One hidden answer, four clues revealed
one at a time — hardest first, giveaway last. Guess early for more points,
but wrong guesses cost you. Three modes share one verified question bank: a
Wordle-style **daily**, **more questions** one after another for as long as
you like (called `practice` in the code), and a Jackbox-style **party** mode
(rooms + realtime).

## Scoring

| Clue | Base value |
|---|---|
| 1 | 10 |
| 2 | 8 |
| 3 | 6 |
| 4 | 4 |

**−1 point per wrong guess**, floored at 0. Solve on clue 2 after one miss →
8 − 1 = 7.

## Keyboard

On a computer with a mouse or trackpad, the game plays from the keyboard
alone. The answer box has focus when a question opens and gets it back after
every new clue, so you can start typing straight away.

| Screen | Key | Action |
|---|---|---|
| Question | Enter | Guess |
| Question | Tab to *Next clue* or *Give up*, then Enter | Skip a clue, or give up |
| Daily result | Enter | Play more questions |
| Result after any other question | Enter | Next question |
| Party entry | Enter | Create or join the room |
| Party lobby (host) | Enter | Start the game |
| Party round over (host) | Enter | Next round |

Buttons that Enter triggers show a small "↵ Enter" key cap. On phones and
tablets nothing is focused automatically and the key caps are hidden, because
focusing the answer box there would open the on-screen keyboard over the
clues.

A result screen ignores Enter for its first 0.4 seconds. Without that, a
quick double press on a winning guess would skip straight past the answer.

## Run it

```bash
pnpm install
pnpm dev        # http://localhost:3000 — daily mode, zero config
pnpm test       # vitest unit suite (engine + bank integrity checks)
pnpm typecheck  # tsc over the whole project, tests included
pnpm build      # production build
pnpm storybook  # http://localhost:6006 — every screen and component, no server needed
```

With no environment variables the app serves the local question bank —
**154 questions, zero config**:

- 4 public sample questions (the spec's worked examples) in `lib/questions/seed.ts`
- 150 committed questions in `lib/questions/extraBank.ts`
- *(optional)* whatever is in `lib/questions/private-bank.json` — a gitignored
  file for extra hand-verified questions kept out of the public repo so
  upcoming dailies can't be spoiled. The app runs fine without it.

Add Supabase env vars (see `.env.example`) to serve from Postgres instead;
apply the migrations in `supabase/migrations/` in order first, then load the
committed bank into the database:

```bash
# apply migrations first, then:
NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... pnpm sync-bank
```

`pnpm sync-bank` copies the committed bank (`SEED_QUESTIONS` + `EXTRA_QUESTIONS`
+ any private bank) into the `triveal_*` tables as `verified` questions. It is
idempotent — it dedupes by `answer_canonical` and inserts only what's missing —
so re-run it whenever you add questions. Without this step a Supabase-backed
deploy would serve only whatever is already in the database, not the committed
bank.

Flags:

- `--dry-run` previews what would change and writes nothing. On its own it just
  reports the local bank (no credentials needed); combined with `--update` it
  reads the DB to compute the diff, so credentials are required.
- `--update` also reconciles questions **already** in the DB whose committed
  content changed — the answer/aliases/category/difficulty, the clues, or the
  decoys — rewriting only the parts that differ. Use it after editing existing
  questions (a plain sync inserts new questions but never touches existing
  rows). It matches on `answer_canonical`, so changing the answer text itself
  reads as a new question rather than an edit, and it never deletes questions.

## Answer pictures and summaries

When a round ends, the revealed answer gets a picture beside it (a salt
shaker for "Salt", an octopus for "Octopus") and the first two sentences of
its Wikipedia article, with a link to read the rest. The picture is the
article's lead image. Both come from one API request, fetched after the
reveal (so nothing in the round waits on it) and cached for a month. No API
key, no configuration.

Two rules keep it honest:

- **Free pictures only.** Only files hosted on Wikimedia Commons are used;
  English Wikipedia's own uploads (`upload.wikimedia.org/wikipedia/en/…`) are
  mostly non-free fair-use posters and logos that a game has no right to reuse.
  So most people, places, animals and objects get a picture, while film,
  TV and game answers usually don't.
- **The right picture or none.** A bare answer that lands on a disambiguation
  page falls back to a category-scoped search, and search results are only
  accepted when the article title *is* the answer — a confidently wrong picture
  is worse than no picture. Answers whose plain name means something else
  ("Apple", "Queen", "Mercury") are pinned to the right article in
  `ANSWER_PAGE_TITLES` (`lib/questions/answerInfo.ts`); add to that short list
  when a new question needs it. Questions coming from Supabase use their
  `wikipedia_title` column when it is set.

Every picture carries its author and license and links to the Commons file
page. The summary is marked as Wikipedia text under CC BY-SA 4.0 and links
to the article. An answer whose only picture is non-free still gets its
summary. If anything else fails (no article, Wikipedia unreachable, a slow
response), neither is shown.

## Rating questions

Every finished round — daily and practice — ends with **Was it fun?** and
three faces, ☹ / 😐 / ☺. One tap records it.

After that, two more things appear. Both are optional:

1. **How hard was it?** Easy, Medium or Hard. It is separate from the faces
   because an easy question can be fun and a hard one can be dull. The answers
   use the same words as the question's own `difficulty` label, so the two can
   be compared.
2. **Quick options.** The player can pick any number of them:
   - **☹ and 😐:** Boring clue, Clues too similar, Confusing wording, Never
     heard of it, Wrong fact, My answer should count.
   - **☺:** Great clue, Learned something, Fun topic, Wrong fact, My answer
     should count.

An option about a clue then asks which clue, listing only the clues the player
saw. If they saw just one, that clue is filled in and nothing is asked. "Clues
too similar" is offered only after two clues, and "My answer should count" only
after a wrong guess. "Add a note" is there for anything the options don't cover.

Every tap saves by itself; there is no submit button. Changing the face or the
options revises the rating already sent rather than adding a second one. Your
choices are remembered locally, so re-opening a finished daily shows them
instead of asking again.

Each rating also stores which clue the player solved on and what they guessed
wrong, with no extra taps. That is why "Easy" doesn't ask which clue gave the
answer away: the clue they solved on stands in for it. It can be wrong, for
example when clue 1 gave it away but the player waited for clue 2 to be sure.

The difficulties and options live in `lib/ratings/tags.ts`. Each one has a `fix`, the edit it
should lead to. Adding an option there is enough: no migration is needed.

### Reviewing them

`/ratings` lists every rated question, **worst first**, with the answer, its
category, the three counts, a score from −1 (unanimously bad) to +1
(unanimously good), how many raters actually solved it, and any notes. Sort
by best, most-rated or most-recent from the links at the top. A second row of
links counts each difficulty and quick option; follow one to see only those
questions, such as everything marked "Easy".

Each card also carries the question itself, because a score doesn't say what
went wrong:

- **The difficulty and quick options** players picked, how many picked each,
  and what to do about it. For a difficulty, that depends on the faces: an easy
  question everyone enjoyed is fine, but one somebody didn't enjoy needs a
  harder clue. The card also says when players disagree with the question's own
  difficulty label. "My answer should count" lists what those players guessed.
- **The clue ladder** in play order, hardest first, labelled with what each
  clue is worth, how many raters solved on it, and any options that name it.
  "Easy" is shown on the clue those players solved on.
- **The decoys**, ordered by the clue that eliminates them. Any decoy that no
  clue rules out is flagged in pink as *never ruled out* and sorted last: it
  means the question stays ambiguous to the end, which is often what a bad
  rating is really complaining about.

The page shows answers, so it is private:

- With `TRIVEAL_ADMIN_TOKEN` set, it needs `?key=<that value>` — anything else
  404s.
- With the variable unset it works in `pnpm dev` and **404s in production**,
  so an unconfigured deploy can't leak upcoming dailies.

Ratings are stored per question id, which is enough context to read them
fairly: a "bad" from someone who never solved the round is not the same
complaint as a "bad" from someone who breezed through it, and the page shows
the solve count next to the score.

### Where they are stored

| Environment | Store |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` | Postgres (`triveal_question_ratings`) |
| anything else | `.triveal/ratings.json` in the project root (gitignored) |

The file store exists so the whole loop works in `pnpm dev` with zero config.
It is **not** durable on Vercel — serverless filesystems are per-request — so
a deploy that should keep its ratings needs the Supabase pair above, plus
migrations `0004_question_ratings.sql` and `0005_rating_details.sql` applied.
Apply 0005 **before** deploying the code that uses it: without its columns,
ratings can't be saved. The review page says which store it read from, and
warns when it's the file.

The ratings table carries RLS with no policies at all: only the service role
touches it, so the anon key can neither read other people's notes nor rewrite
a rating. That is also why the anon key alone isn't enough to turn the
Supabase store on.

## Deploy

This is a stock Next.js app, so [Vercel](https://vercel.com) hosts it with
**no configuration** — it auto-detects Next.js and pnpm, and the committed
question bank means the deployed site is playable immediately (daily +
practice) without any environment variables.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/byebrianwong/triveal)

### Recommended: connect the repo (push-to-deploy)

1. In the [Vercel dashboard](https://vercel.com/new), **Add New → Project**
   and import `byebrianwong/triveal`.
2. Accept the auto-detected settings (Framework: Next.js, Build: `next build`,
   Install: `pnpm install`) and **Deploy**.
3. Every push to `main` now ships automatically, and PRs get preview URLs.

That's the whole setup — no env vars required.

### Optional environment variables

Set these in **Project → Settings → Environment Variables** only if you want
the extras; all are optional:

| Variable | Purpose |
|---|---|
| `TRIVEAL_PRIVATE_BANK` | base64 of `private-bank.json`, to add private questions on top of the committed bank. Generate with `base64 -i lib/questions/private-bank.json`. |
| `TRIVEAL_ADMIN_TOKEN` | password for the `/ratings` review page. Without it that page 404s in production. |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | serve questions from Supabase Postgres instead of the local bank. |

`lib/questions/privateBank.ts` reads `TRIVEAL_PRIVATE_BANK` first, then the
local file — so dev uses the file and prod uses the env var when set.

### Or deploy from the CLI

```bash
pnpm dlx vercel        # first run links/creates the project
pnpm dlx vercel --prod # ship to production
```

## Party mode (multiplayer)

Party mode needs a Supabase project (Postgres + Realtime). Daily and practice
modes do **not** — skip this section entirely if you only want single-player.

All Triveal tables are prefixed `triveal_` so the schema is safe to apply to
a **shared** Supabase project used by other apps — the prefix namespaces them
inside `public` without needing custom "exposed schemas" config.

**One-time setup:**

1. In the Supabase dashboard, open **SQL Editor** and run every file in
   `supabase/migrations/` in numeric order, starting with `0001_init.sql`.
   All of them are idempotent, so re-running is safe.

   `0002` is required for any project provisioned before it existed: `0001`
   creates its tables with `if not exists`, so re-running it will *not* repair
   an existing schema. See "Cleaning up old rooms" below for what it fixes.
2. Add these env vars in **Vercel → Project → Settings → Environment
   Variables** (and to a local `.env.local` if you want party mode in `pnpm
   dev`):

   | Variable | Where to find it |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Settings → API → Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Settings → API → anon/public key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Settings → API → service_role key (server-only) |

3. Redeploy. `supabaseConfigured()` flips on automatically when the URL + a key
   are present.

The pure party engine (room codes, first-correct-wins resolution, per-clue
scoring, standings) lives in `lib/game/party.ts` and is unit-tested
independently of Supabase.

### Cleaning up old rooms

Party rooms are disposable — a game runs for minutes and is never revisited —
so they need sweeping up, or `triveal_games` grows without bound.

```bash
NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... pnpm cleanup-rooms
```

By default this removes finished rooms older than 2 hours (long enough that a
results screen someone left open still resolves) and lobby/active rooms older
than 24 hours (abandoned mid-play). Tune with `--finished-grace=<hours>` and
`--abandoned-after=<hours>`; preview with `--dry-run`. It is a thin wrapper
over the `triveal_cleanup_stale_games()` SQL function, so you can equally call
it from the SQL editor or from pg_cron — see the note at the end of
`0002_player_delete_cascade.sql`.

`0002` is what makes this possible at all. `0001` created
`triveal_guesses.player_id` with no `on delete` action, so deleting a game
aborted with a foreign-key violation the moment the room contained a single
guess — rooms could be created but never removed. `0002` gives that column
`on delete cascade`, and gives `triveal_rounds.winner_player_id` `on delete
set null` (it blocked deleting an individual player who had won a round).

## Layout

```
app/                 Next.js App Router; server actions keep answers server-side.
                     app/ratings is the private question-review page.
components/          the screens: DailyGame, PracticeGame, Party*, ResultScreen,
                     HistorySheet, ShareComic, RateQuestion
components/comic/    the comic itself: clue panels, the result picture, buttons, and
                     the share picture drawn on a canvas
lib/cast/            the seven characters: their lines, where each drawing's mouth and
                     hands are, and the rule for who hosts
public/cast/         the characters' drawings (SVG)
lib/game/            pure game logic (no React/Supabase) — scoring, matching,
                     round state, streaks, share card. Portable to RN later.
lib/questions/       public samples + gitignored private bank + data source
                     (env-gated Supabase fallback) + answer picture/summary lookup
lib/ratings/         question feedback: types, pure roll-up, and the store
                     (Supabase, or a local JSON file with zero config)
lib/supabase/        server-side (service role) + browser (anon realtime) clients
supabase/migrations/ full schema incl. party mode tables + realtime
pipeline/            offline question bank builder (Kaggle -> Wikipedia ->
                     generate -> verify -> Supabase). See pipeline/README.md.
                     Also the party-room cleanup script (pnpm cleanup-rooms).
mocks/               design exploration HTML (Starlit stage etc.)
.storybook/          Storybook config, stand-in server actions, and story fixtures
```

## Visual tests (Storybook + Chromatic)

Every screen and component has Storybook stories in `components/*.stories.tsx`.
The screen stories render the real page; only the server actions (and the
browser Supabase client) are swapped for stand-ins in `.storybook/mocks/`,
which return the fixed data in `.storybook/fixtures.ts`. So stories need no
database, no network and no `.env`.

- **Run locally:** `pnpm storybook`. Each story's play function also checks
  what's on screen (the Interactions panel shows the result), and the
  Accessibility panel runs axe.
- **On every pull request** the Chromatic workflow publishes Storybook and
  snapshots each story at phone (375×812) and desktop (1440×900) size, with
  animations off. Changes show up in Chromatic's "UI Tests" check for review.
  Merges to `main` become the new baseline automatically.
- **Adding a story:** put it next to the component. For a whole screen, set
  `parameters: { screen: true }` and wrap it in `StageFrame`. To change what
  a server action returns, use `mocked(fn).mockResolvedValue(...)` in the
  story's `beforeEach`; every stand-in is reset before each story.
- Project: [triveal on Chromatic](https://www.chromatic.com/builds?appId=6ab991a1a33e4f1ebdd2e276).
  The workflow needs the `CHROMATIC_PROJECT_TOKEN` repository secret.

## Design

Each question is a four-panel comic. A character says the clues, one per
panel, and gets less patient with each. The points on offer are in a
starburst. A wrong guess is crossed out on the character's sign. After a
solve, the character holds up the answer's picture.

There are seven characters: goose, toaster, snowman, squirrel, pig, sheep and
reindeer. One hosts a whole visit. After an hour without a move, the next
question brings a different one, picked at random. A finished daily keeps the
character it was played with. In party mode everyone sees the same host, and
each player gets a different face.

On a phone one panel shows at a time, with small ones above it for going back
to earlier clues. On a desktop all four are side by side. The daily can be
shared as a picture. It shows how the round went, but not the answer, the
clues or the guesses.

## Status

- ✅ Daily mode: playable end to end, streaks + solve distribution in
  localStorage, spoiler-free share card, keyboard + screen-reader +
  reduced-motion support
- ✅ Question engine: matching (aliases, typo tolerance, decoy rejection),
  scoring, round state — 35 unit tests
- ✅ Answer pictures and summaries: freely-licensed Wikimedia Commons art and
  the article's opening lines on every reveal (daily, practice and party),
  credited and degrading to nothing
- ✅ Question ratings: how fun, how hard, quick options and an optional note,
  reviewed worst-first at `/ratings` (see "Rating questions")
- ✅ Supabase schema + env-gated data layer (seed fallback with zero config)
- ✅ Pipeline scaffolded end to end (needs ANTHROPIC_API_KEY + kaggle CSV)
- 🚧 Party mode: fully built — pure engine (`lib/game/party.ts`, unit-tested),
  namespaced schema, server actions, realtime hook, and lobby/round/results
  UI. Needs a Supabase project to run (see "Party mode" above); realtime not
  yet exercised end-to-end against a live database.
- ⬜ Real mascot art (current star is a placeholder)
