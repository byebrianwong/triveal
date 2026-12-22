-- Rating details: what a player thought was wrong (or good) about a question,
-- which clue they meant, and how their round went. A face alone says a question
-- is bad; these columns say what to change.
--
-- Run this before deploying the code that uses it. The old code ignores the new
-- columns, but the new code cannot save a rating without them.
--
-- Idempotent, like every migration here: safe to re-run.

alter table triveal_question_ratings
  -- The quick options the player picked. Each key is a tag from
  -- lib/ratings/tags.ts and its value lists the clue numbers (1-based) it is
  -- about: {"too-easy": [1], "too-hard": []}. An empty list means the player
  -- named no clue. Tag names are checked in the app, not here, so adding a tag
  -- needs no migration.
  add column if not exists tags jsonb not null default '{}'::jsonb
    check (jsonb_typeof(tags) = 'object'),
  -- Which clue (1-based) the player solved on. Null when they didn't solve it,
  -- and for every rating made before this column existed.
  add column if not exists solved_clue smallint check (solved_clue >= 1),
  -- What the player guessed before solving or running out of clues. Needed to
  -- act on "my answer should count": it shows which answer was turned away.
  add column if not exists wrong_guesses text[] not null default '{}';
