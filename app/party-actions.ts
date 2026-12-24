"use server";

/**
 * Party-mode server actions. Everything that touches the answer or decides a
 * winner happens here, server-side, with the Supabase service-role key. The
 * client only ever receives sanitized state: clue texts up to the revealed
 * index, scores, and the answer and remaining clues only once a round has
 * resolved.
 *
 * Party mode requires Supabase to be configured WITH the service-role key —
 * RLS grants anon only SELECT on the coordination tables, so all writes (and
 * reads of the server-only question mapping) must go through the service role.
 */

import { matchGuess } from "@/lib/game/answerMatch";
import { clueValue } from "@/lib/game/scoring";
import {
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  rankStandings,
  DEFAULT_PARTY_ROUNDS,
  MAX_PLAYERS,
  type PartyStanding,
} from "@/lib/game/party";
import type { Question } from "@/lib/game/types";
import { getQuestionById, getRandomQuestion } from "@/lib/questions/source";
import { getServerSupabase } from "@/lib/supabase/questions";

const MAX_NAME = 24;
const MAX_GUESS = 120;

function assertPartyEnabled(): void {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      "Party mode is unavailable: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
}

function cleanName(raw: string): string {
  return String(raw ?? "").trim().slice(0, MAX_NAME);
}

/**
 * A failure the player should read, such as a wrong room code. Returned rather
 * than thrown: production builds replace the message of anything a server
 * action throws with a generic one.
 */
export interface PartyFailure {
  ok: false;
  error: string;
}

function failure(error: string): PartyFailure {
  return { ok: false, error };
}

// --- DTOs sent to the client -------------------------------------------------

export interface PartyPlayerDto {
  id: string;
  name: string;
  score: number;
  isHost: boolean;
  /**
   * Left after the game started. Still listed, so everyone else keeps their
   * face and a round they won keeps its winner, but not in the standings.
   */
  left?: boolean;
}

export interface PartyRoundDto {
  roundNumber: number;
  /** 0-based index of the clue currently showing. */
  clueIndex: number;
  clueCount: number;
  /** Clue texts revealed so far (0..clueIndex). Future clues are withheld. */
  revealedClues: string[];
  /** Clues the round never reached. Empty until the round has resolved. */
  unseenClues: string[];
  category: string;
  status: "revealing" | "resolved";
  winner: { playerId: string; name: string } | null;
  /** Answer only once the round has resolved; null while in play. */
  answer: string | null;
  /**
   * Question id, sent only alongside the answer: it feeds the answer-picture
   * lookup, and local bank ids are answer slugs, so it stays server-side while
   * the round is live.
   */
  questionId: string | null;
  youLockedOut: boolean;
  youWon: boolean;
}

export interface PartyStateDto {
  gameId: string;
  roomCode: string;
  status: "lobby" | "active" | "finished";
  currentRound: number;
  totalRounds: number;
  youAreHost: boolean;
  players: PartyPlayerDto[];
  round: PartyRoundDto | null;
  standings: PartyStanding[];
}

export interface CreateRoomResult {
  ok: true;
  gameId: string;
  playerId: string;
  roomCode: string;
}

export interface JoinRoomResult {
  ok: true;
  gameId: string;
  playerId: string;
}

// --- Internal helpers --------------------------------------------------------

interface GameSettings {
  totalRounds?: number;
  /** Ids of players who left the room. */
  left?: string[];
}

interface GameRow {
  id: string;
  room_code: string;
  host_player_id: string | null;
  status: "lobby" | "active" | "finished";
  settings: GameSettings | null;
  current_round: number;
}

interface PlayerRow {
  id: string;
  name: string;
  score: number;
  is_host: boolean;
  joined_at: string;
}

interface RoundRow {
  id: string;
  round_number: number;
  current_clue: number;
  clue_count: number;
  state: "revealing" | "resolved";
  winner_player_id: string | null;
}

/** The game, or null once the room has been cleaned up. */
async function findGame(gameId: string): Promise<GameRow | null> {
  const sb = getServerSupabase();
  const { data, error } = await sb
    .from("triveal_games")
    .select("id, room_code, host_player_id, status, settings, current_round")
    .eq("id", gameId)
    .maybeSingle();
  if (error) throw new Error("Could not load the game.");
  return data as GameRow | null;
}

async function loadGame(gameId: string): Promise<GameRow> {
  const game = await findGame(gameId);
  if (!game) throw new Error("Game not found.");
  return game;
}

async function loadPlayers(gameId: string): Promise<PlayerRow[]> {
  const sb = getServerSupabase();
  const { data, error } = await sb
    .from("triveal_players")
    .select("id, name, score, is_host, joined_at")
    .eq("game_id", gameId)
    .order("joined_at", { ascending: true });
  if (error) throw new Error("Could not load players.");
  return (data ?? []) as PlayerRow[];
}

async function loadRound(gameId: string, roundNumber: number): Promise<RoundRow | null> {
  const sb = getServerSupabase();
  const { data, error } = await sb
    .from("triveal_rounds")
    .select("id, round_number, current_clue, clue_count, state, winner_player_id")
    .eq("game_id", gameId)
    .eq("round_number", roundNumber)
    .maybeSingle();
  if (error || !data) return null;
  return data as RoundRow;
}

async function questionForRound(roundId: string): Promise<Question> {
  const sb = getServerSupabase();
  const { data, error } = await sb
    .from("triveal_round_questions")
    .select("question_ref")
    .eq("round_id", roundId)
    .maybeSingle();
  if (error || !data) throw new Error("Round question missing.");
  const question = await getQuestionById(data.question_ref as string);
  if (!question) throw new Error("Round question not found in bank.");
  return question;
}

/** Create a round with a fresh question not yet used in this game. */
async function createRound(gameId: string, roundNumber: number): Promise<void> {
  const sb = getServerSupabase();

  // Exclude questions already used this game so rounds don't repeat.
  const { data: roundRows } = await sb
    .from("triveal_rounds")
    .select("id")
    .eq("game_id", gameId);
  const roundIds = (roundRows ?? []).map((r) => r.id as string);
  let used: string[] = [];
  if (roundIds.length) {
    const { data: refRows } = await sb
      .from("triveal_round_questions")
      .select("question_ref")
      .in("round_id", roundIds);
    used = (refRows ?? []).map((r) => r.question_ref as string);
  }

  const question = await getRandomQuestion(used);

  const { data: round, error: roundErr } = await sb
    .from("triveal_rounds")
    .insert({
      game_id: gameId,
      round_number: roundNumber,
      current_clue: 1,
      clue_count: question.clues.length,
      clue_started_at: new Date().toISOString(),
      state: "revealing",
    })
    .select("id")
    .single();
  if (roundErr || !round) throw new Error("Could not start the round.");

  const { error: linkErr } = await sb
    .from("triveal_round_questions")
    .insert({ round_id: round.id, question_ref: question.id });
  if (linkErr) {
    await sb.from("triveal_rounds").delete().eq("id", round.id);
    throw new Error("Could not start the round.");
  }
}

async function playerLockedOut(roundId: string, playerId: string, cluePos: number): Promise<boolean> {
  const sb = getServerSupabase();
  const { data } = await sb
    .from("triveal_guesses")
    .select("id")
    .eq("round_id", roundId)
    .eq("player_id", playerId)
    .eq("clue_position", cluePos)
    .eq("is_correct", false)
    .limit(1);
  return Boolean(data?.length);
}

// --- Public actions ----------------------------------------------------------

export async function createPartyRoom(hostName: string): Promise<CreateRoomResult | PartyFailure> {
  assertPartyEnabled();
  const name = cleanName(hostName);
  if (!name) return failure("Please enter a name.");
  const sb = getServerSupabase();

  // Find a free room code (unique index guards against races).
  let gameId: string | null = null;
  let roomCode = "";
  for (let attempt = 0; attempt < 12 && !gameId; attempt++) {
    roomCode = generateRoomCode();
    const { data, error } = await sb
      .from("triveal_games")
      .insert({ room_code: roomCode, status: "lobby", settings: { totalRounds: DEFAULT_PARTY_ROUNDS } })
      .select("id")
      .single();
    if (!error && data) gameId = data.id as string;
    else if (error && error.code !== "23505") return failure("Could not create the room.");
  }
  if (!gameId) return failure("Could not find a free room code. Try again.");

  const { data: player, error: playerErr } = await sb
    .from("triveal_players")
    .insert({ game_id: gameId, name, is_host: true })
    .select("id")
    .single();
  if (playerErr || !player) return failure("Could not create the room.");

  await sb.from("triveal_games").update({ host_player_id: player.id }).eq("id", gameId);
  return { ok: true, gameId, playerId: player.id as string, roomCode };
}

export async function joinPartyRoom(
  roomCode: string,
  name: string,
): Promise<JoinRoomResult | PartyFailure> {
  assertPartyEnabled();
  const cleanCode = normalizeRoomCode(roomCode);
  if (!isValidRoomCode(cleanCode)) return failure("That room code isn’t valid.");
  const playerName = cleanName(name);
  if (!playerName) return failure("Please enter a name.");
  const sb = getServerSupabase();

  const { data: game, error: gameErr } = await sb
    .from("triveal_games")
    .select("id, status")
    .eq("room_code", cleanCode)
    .maybeSingle();
  if (gameErr) return failure("Could not join the room.");
  if (!game) return failure("No room with that code.");
  if (game.status !== "lobby") return failure("That game has already started.");

  const countPlayers = async () => {
    const { count, error } = await sb
      .from("triveal_players")
      .select("id", { count: "exact", head: true })
      .eq("game_id", game.id);
    return error ? null : count;
  };
  const before = await countPlayers();
  if (before === null) return failure("Could not join the room.");
  if (before >= MAX_PLAYERS) return failure("That room is full.");

  const { data: player, error } = await sb
    .from("triveal_players")
    .insert({ game_id: game.id, name: playerName })
    .select("id")
    .single();
  if (error || !player) return failure("Could not join the room.");

  // Two people can both see the last free seat and both take it. Counting
  // again afterwards means whoever lands past the limit steps back out.
  const after = await countPlayers();
  if (after === null || after > MAX_PLAYERS) {
    await sb.from("triveal_players").delete().eq("id", player.id);
    return failure(after === null ? "Could not join the room." : "That room is full.");
  }
  return { ok: true, gameId: game.id as string, playerId: player.id as string };
}

/**
 * Take a player out of a room. If they were the host, whoever joined earliest
 * of those still there takes over, so the game can go on. Before the game
 * starts the player is deleted; after that they are marked as left, because
 * deleting them would also delete their guesses and any round they won.
 */
export async function leavePartyRoom(gameId: string, playerId: string): Promise<void> {
  assertPartyEnabled();
  const sb = getServerSupabase();

  for (let attempt = 0; attempt < 8; attempt++) {
    const game = await findGame(gameId);
    // A finished game keeps its standings as they are.
    if (!game || game.status === "finished") return;
    const settings = game.settings ?? {};
    const left = settings.left ?? [];
    if (left.includes(playerId)) return;

    const players = await loadPlayers(gameId);
    if (!players.some((p) => p.id === playerId)) return;
    const staying = players.filter((p) => p.id !== playerId && !left.includes(p.id));

    const update: Partial<GameRow> = { settings: { ...settings, left: [...left, playerId] } };
    if (staying.length === 0) update.status = "finished";
    else if (!staying.some((p) => p.id === game.host_player_id)) update.host_player_id = staying[0].id;

    // Only if nobody else left meanwhile; otherwise look again, or the room
    // could be handed to someone who has just gone.
    const { data, error } = await sb
      .from("triveal_games")
      .update(update)
      .eq("id", gameId)
      .eq("status", game.status)
      .eq("settings", JSON.stringify(settings))
      .select("id");
    if (error) throw new Error("Could not leave the room.");
    if (!data?.length) continue;

    if (game.status === "lobby") {
      await sb.from("triveal_players").delete().eq("id", playerId);
    }
    return;
  }
  throw new Error("Could not leave the room.");
}

export async function startPartyGame(
  gameId: string,
  playerId: string,
): Promise<{ ok: true } | PartyFailure> {
  assertPartyEnabled();
  const game = await findGame(gameId);
  if (!game) return failure("This room has closed.");
  if (game.host_player_id !== playerId) return failure("Only the host can start.");

  const sb = getServerSupabase();
  const { data: started, error } = await sb
    .from("triveal_games")
    .update({ status: "active", current_round: 1 })
    .eq("id", gameId)
    .eq("status", "lobby")
    .select("id");
  if (error) return failure("Could not start the game. Try again.");
  // Nothing to start: an earlier tap already did.
  if (started?.length) await createRound(gameId, 1);
  return { ok: true };
}

export interface PartyGuessResult {
  accepted: boolean;
  correct: boolean;
  wonRound: boolean;
  /** True when the guess was right but another player resolved it first. */
  tooLate: boolean;
}

export async function submitPartyGuess(
  gameId: string,
  playerId: string,
  guess: string,
): Promise<PartyGuessResult> {
  assertPartyEnabled();
  const noop = { accepted: false, correct: false, wonRound: false, tooLate: false };
  const game = await loadGame(gameId);
  if (game.status !== "active" || game.settings?.left?.includes(playerId)) return noop;

  const round = await loadRound(gameId, game.current_round);
  if (!round || round.state !== "revealing") return noop;
  if (await playerLockedOut(round.id, playerId, round.current_clue)) return noop;

  const question = await questionForRound(round.id);
  const match = matchGuess(question, String(guess).slice(0, MAX_GUESS));
  const sb = getServerSupabase();

  const { error: insErr } = await sb.from("triveal_guesses").insert({
    round_id: round.id,
    player_id: playerId,
    clue_position: round.current_clue,
    answer_text: String(guess).slice(0, MAX_GUESS),
    is_correct: match.correct,
  });

  // Unique partial index (one correct per round) makes first-correct-wins
  // atomic: a second correct insert fails with 23505 -> this player was late.
  if (insErr) {
    if (match.correct && insErr.code === "23505") {
      return { accepted: true, correct: true, wonRound: false, tooLate: true };
    }
    return noop;
  }

  if (!match.correct) {
    return { accepted: true, correct: false, wonRound: false, tooLate: false };
  }

  // This player recorded the first correct guess: resolve + award points.
  const points = clueValue(round.current_clue - 1);
  await sb
    .from("triveal_rounds")
    // The clue is set too, in case the host revealed the next one while this
    // guess was being checked: the screen shows the points for this clue.
    .update({
      state: "resolved",
      winner_player_id: playerId,
      current_clue: round.current_clue,
    })
    .eq("id", round.id);
  const { data: me } = await sb
    .from("triveal_players")
    .select("score")
    .eq("id", playerId)
    .maybeSingle();
  await sb
    .from("triveal_players")
    .update({ score: (me?.score ?? 0) + points })
    .eq("id", playerId);

  return { accepted: true, correct: true, wonRound: true, tooLate: false };
}

/**
 * Move the room on from the clue the host was looking at (`clueIndex`,
 * 0-based). A second tap that names a clue already passed does nothing.
 */
export async function revealNextPartyClue(
  gameId: string,
  playerId: string,
  roundNumber: number,
  clueIndex: number,
): Promise<void> {
  assertPartyEnabled();
  const game = await loadGame(gameId);
  if (game.host_player_id !== playerId) throw new Error("Only the host can reveal clues.");
  const round = await loadRound(gameId, game.current_round);
  if (!round || round.state !== "revealing") return;
  if (round.round_number !== roundNumber || round.current_clue !== clueIndex + 1) return;

  // After the last clue, with no winner, the round resolves.
  const update =
    round.current_clue < round.clue_count
      ? { current_clue: round.current_clue + 1, clue_started_at: new Date().toISOString() }
      : { state: "resolved" };
  // Conditions repeated here: a guess or another tap may have got in first.
  await getServerSupabase()
    .from("triveal_rounds")
    .update(update)
    .eq("id", round.id)
    .eq("current_clue", round.current_clue)
    .eq("state", "revealing");
}

export async function startNextPartyRound(gameId: string, playerId: string): Promise<void> {
  assertPartyEnabled();
  const game = await loadGame(gameId);
  if (game.host_player_id !== playerId) throw new Error("Only the host can advance.");
  if (game.status !== "active") return;

  const round = await loadRound(gameId, game.current_round);
  if (!round || round.state !== "resolved") return; // finish the current round first

  const totalRounds = game.settings?.totalRounds ?? DEFAULT_PARTY_ROUNDS;
  const sb = getServerSupabase();
  if (game.current_round >= totalRounds) {
    await sb.from("triveal_games").update({ status: "finished" }).eq("id", gameId);
    return;
  }
  const next = game.current_round + 1;
  const { data: advanced } = await sb
    .from("triveal_games")
    .update({ current_round: next })
    .eq("id", gameId)
    .eq("current_round", game.current_round)
    .select("id");
  // Another tap may already have moved the room on.
  if (advanced?.length) await createRound(gameId, next);
}

export async function getPartyState(
  gameId: string,
  playerId: string,
): Promise<PartyStateDto | PartyFailure> {
  assertPartyEnabled();
  const game = await findGame(gameId);
  if (!game) return failure("This room has closed.");
  const players = await loadPlayers(gameId);
  const totalRounds = game.settings?.totalRounds ?? DEFAULT_PARTY_ROUNDS;

  const leftIds = game.settings?.left ?? [];
  const staying = players.filter((p) => !leftIds.includes(p.id));

  const playerDtos: PartyPlayerDto[] = (game.status === "lobby" ? staying : players).map((p) => ({
    id: p.id,
    name: p.name,
    score: p.score,
    isHost: p.id === game.host_player_id,
    left: leftIds.includes(p.id),
  }));
  const standings = rankStandings(
    staying.map((p) => ({ id: p.id, name: p.name, score: p.score, joinedAt: p.joined_at })),
  );

  let round: PartyRoundDto | null = null;
  if (game.status !== "lobby") {
    const r = await loadRound(gameId, game.current_round);
    if (r) {
      const question = await questionForRound(r.id);
      const clueTexts = [...question.clues]
        .sort((a, b) => a.position - b.position)
        .map((c) => c.text);
      const winnerPlayer = r.winner_player_id
        ? players.find((p) => p.id === r.winner_player_id) ?? null
        : null;
      round = {
        roundNumber: r.round_number,
        clueIndex: r.current_clue - 1,
        clueCount: r.clue_count,
        revealedClues: clueTexts.slice(0, r.current_clue),
        unseenClues: r.state === "resolved" ? clueTexts.slice(r.current_clue) : [],
        category: question.category,
        status: r.state,
        winner: winnerPlayer ? { playerId: winnerPlayer.id, name: winnerPlayer.name } : null,
        answer: r.state === "resolved" ? question.answer : null,
        questionId: r.state === "resolved" ? question.id : null,
        youLockedOut:
          r.state === "revealing" && (await playerLockedOut(r.id, playerId, r.current_clue)),
        youWon: r.winner_player_id === playerId,
      };
    }
  }

  return {
    gameId,
    roomCode: game.room_code,
    status: game.status,
    currentRound: game.current_round,
    totalRounds,
    youAreHost: game.host_player_id === playerId,
    players: playerDtos,
    round,
    standings,
  };
}
