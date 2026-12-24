"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getBrowserSupabase } from "@/lib/supabase/browserClient";
import { getPartyState, type PartyStateDto } from "@/app/party-actions";

/**
 * Live party state for one player. Realtime (Postgres changes on this game's
 * coordination tables) triggers a re-fetch of sanitized state via the server
 * action; a slow interval poll runs alongside as a safety net so the game
 * still progresses if a realtime event is missed or realtime is unconfigured.
 */
export function usePartyState(gameId: string | null, playerId: string | null) {
  const [state, setState] = useState<PartyStateDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The last refresh didn't get through. The next poll tries again. */
  const [lostConnection, setLostConnection] = useState(false);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (!gameId || !playerId || inFlight.current) return;
    inFlight.current = true;
    try {
      const next = await getPartyState(gameId, playerId);
      if ("error" in next) {
        setError(next.error);
      } else {
        setState(next);
        setLostConnection(false);
        setError(null);
      }
    } catch {
      setLostConnection(true);
    } finally {
      inFlight.current = false;
    }
  }, [gameId, playerId]);

  useEffect(() => {
    if (!gameId || !playerId) return;
    let active = true;
    const kick = () => {
      if (active) void refresh();
    };
    kick();

    const sb = getBrowserSupabase();
    const channel = sb
      ?.channel(`party:${gameId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "triveal_games", filter: `id=eq.${gameId}` },
        kick,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "triveal_players", filter: `game_id=eq.${gameId}` },
        kick,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "triveal_rounds", filter: `game_id=eq.${gameId}` },
        kick,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "triveal_guesses" },
        kick,
      )
      .subscribe();

    // Safety-net poll (also covers environments without realtime).
    const interval = setInterval(kick, 3000);

    return () => {
      active = false;
      clearInterval(interval);
      if (sb && channel) sb.removeChannel(channel);
    };
  }, [gameId, playerId, refresh]);

  // Someone already in a game stays on it through a dropped connection.
  // The last room's state is dropped as soon as the player is in another one.
  const current = state?.gameId === gameId ? state : null;
  const unreachable = lostConnection && !current ? "Lost connection to the game." : null;
  return { state: current, error: error ?? unreachable, refresh };
}
