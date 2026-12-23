import type { PartyStateDto } from "@/app/party-actions";
import type { CastId } from "@/lib/cast/cast";
import { partyFaces, partyHost } from "@/lib/cast/session";

/**
 * The character hosting a party, and each player's face. Worked out from the
 * game's id and the joining order, which every player's browser has, so
 * everyone sees the same ones and nothing extra is stored.
 */
export function partyCast(state: Pick<PartyStateDto, "gameId" | "players">): {
  host: CastId;
  faceOf: (playerId: string) => string;
} {
  const host = partyHost(state.gameId);
  const faces = partyFaces(host);
  return {
    host,
    faceOf: (playerId) => {
      const seat = state.players.findIndex((p) => p.id === playerId);
      return faces[Math.max(0, seat) % faces.length];
    },
  };
}
