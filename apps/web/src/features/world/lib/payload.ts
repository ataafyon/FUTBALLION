import type { SavedClub } from "../../team-builder/lib/storage";

export function normalizeInviteCode(value: string): string | null {
  const code = value.trim();
  return /^[A-Za-z0-9]{6}$/.test(code) ? code.toUpperCase() : null;
}

export function buildJoinPayload(club: SavedClub) {
  return {
    p_club: {
      name: club.name,
      short_name: club.shortName,
      crest: club.crest,
      kits: club.kits,
    },
    p_players: club.players.map((player) => ({
      first_name: player.firstName,
      last_name: player.lastName,
      position: player.position,
      role: player.role,
      age: player.age,
      shirt_number: player.shirtNumber,
      appearance: player.appearance,
      attributes: player.attributes,
    })),
  };
}
