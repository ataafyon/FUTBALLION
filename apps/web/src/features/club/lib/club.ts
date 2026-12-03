import type { Crest, Fixture, KitColors, Player } from "@futballion/shared";
import type { LocalSeason } from "../../season/lib/types";
import { averageAge, countByRole, getPlayerRole } from "../../squad/lib/squad";
import type { SavedClub } from "../../team-builder/lib/storage";

export interface ClubAppearance {
  crest: Crest;
  kits: { home: KitColors; away?: KitColors };
}

export type LocalClub = SavedClub & ClubAppearance;

export function summarizeSquad(players: readonly Player[]) {
  const roles = countByRole(players.map((player) => ({ role: getPlayerRole(player) })));
  return { count: players.length, averageAge: players.length ? averageAge(players) : null, roles };
}

export type SquadSummary = ReturnType<typeof summarizeSquad>;

export type NextClubMatch = {
  fixture: Pick<Fixture, "round" | "kickoffAt">;
  atHome: boolean;
  opponent: { name: string; crest: Crest };
};

export function findNextMatch(season: LocalSeason | null, clubId: string) {
  if (!season) return null;

  let next: Fixture | undefined;
  for (const fixture of season.fixtures) {
    if (fixture.result || fixture.round < season.nextRound) continue;
    if (fixture.homeClubId !== clubId && fixture.awayClubId !== clubId) continue;
    if (!next || fixture.round < next.round) next = fixture;
  }
  if (!next) return null;

  const atHome = next.homeClubId === clubId;
  const opponentId = atHome ? next.awayClubId : next.homeClubId;
  const opponent = season.clubs.find((club) => club.id === opponentId);
  return opponent ? { fixture: next, atHome, opponent } : null;
}

export function updateAppearance(club: LocalClub, { crest, kits }: ClubAppearance): LocalClub {
  return {
    ...club,
    crest: crest.type === "designed" ? { ...crest, text: club.shortName } : crest,
    kits,
  };
}
