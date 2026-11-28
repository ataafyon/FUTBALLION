import { applyWeeklyCycle, buildMatchTeam, createLocalSeason, type WeeklyCycleOptions } from "@futballion/matchday";
import type { Player } from "@futballion/shared";
import type { LocalSeason, SeasonClub } from "./types";

export interface UserClubInput extends Omit<SeasonClub, "isUser"> {
  players: Player[];
}

export function pickLineup(players: Player[]) {
  return buildMatchTeam({ id: players[0]?.clubId ?? "", name: "" }, players).team.lineup;
}

export function createDemoSeason({ players, ...userClub }: UserClubInput, seed: number, startDate: string): LocalSeason {
  return createLocalSeason({ userClub, userPlayers: players, seed, startDate });
}

export function playNextRound(season: LocalSeason, options?: Omit<WeeklyCycleOptions, "seed">): LocalSeason {
  return applyWeeklyCycle(season, { ...options, seed: (season.seed + season.nextRound) >>> 0 });
}
