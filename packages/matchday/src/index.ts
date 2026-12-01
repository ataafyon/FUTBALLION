import { createRng, simulateMatchWithTactics } from "@futballion/engine";
import { generateFixtures } from "@futballion/league";
import { CLUBS_PER_LEAGUE, energyAt, type Crest, type Fixture, type Player, type Tactic } from "@futballion/shared";
import { generateBotClub } from "@futballion/worldgen";
import { buildMatchTeam } from "./lineup";
import { updateMatchSquad } from "./player-state";

export { buildMatchTeam } from "./lineup";
export { applyWeeklyCycle, type WeeklyCycleOptions } from "./weekly-cycle";
export { startNextLocalSeason } from "./season-transition";

export interface SeasonClub {
  id: string;
  name: string;
  shortName: string;
  crest: Crest;
  isUser: boolean;
}

export interface LocalSeason {
  version: 1;
  seed: number;
  season: number;
  leagueId: string;
  clubs: SeasonClub[];
  players: Record<string, Player[]>;
  fixtures: Fixture[];
  nextRound: number;
  tactics?: Record<string, Tactic>;
}

interface LocalSeasonOptions {
  userClub: Omit<SeasonClub, "isUser">;
  userPlayers: readonly Player[];
  seed: number;
  startDate?: string;
}

export function createLocalSeason({
  userClub, userPlayers, seed, startDate = "2026-12-01",
}: LocalSeasonOptions): LocalSeason {
  const leagueId = "demo-league";
  const worldId = "demo-world";
  const rng = createRng(seed);
  const { id: userId, name: userName, shortName, crest } = userClub;
  const clubs: SeasonClub[] = [{ id: userId, name: userName, shortName, crest, isUser: true }];
  const players: Record<string, Player[]> = { [userClub.id]: [...userPlayers] };
  const usedNames = new Set([userClub.name]);
  for (let index = 1; clubs.length < CLUBS_PER_LEAGUE; index++) {
    const id = `${worldId}-bot-${index}`;
    if (id === userClub.id) continue;
    const bot = generateBotClub({ id, worldId, leagueId, seed: Math.floor(rng() * 0x100000000), usedNames, startingBudget: 0 });
    const { name, shortName, crest } = bot.club;
    clubs.push({ id, name, shortName, crest, isUser: false });
    usedNames.add(name);
    players[id] = bot.players;
  }
  const fixtures = generateFixtures({ clubIds: clubs.map((club) => club.id), leagueId, season: 1, startDate, seed });
  return { version: 1, seed, season: 1, leagueId, clubs, players, fixtures, nextRound: 1 };
}

export function playRound(season: LocalSeason, round: number, hourlyBonus: (clubId: string) => number = () => 0): LocalSeason {
  if (round !== season.nextRound || !season.fixtures.some((fixture) => fixture.round === round)) return season;

  const clubs = new Map(season.clubs.map((club) => [club.id, club]));
  const players = { ...season.players };
  const side = (id: string) => buildMatchTeam(
    clubs.get(id) ?? { id, name: id }, players[id] ?? [], season.tactics?.[id],
  );
  const fixtures = season.fixtures.map((fixture) => {
    if (fixture.round !== round || fixture.result) return fixture;
    for (const id of [fixture.homeClubId, fixture.awayClubId]) {
      players[id] = (season.players[id] ?? []).map((player) => ({
        ...player, condition: energyAt(player, fixture.kickoffAt, hourlyBonus(id)),
      }));
    }
    const home = side(fixture.homeClubId);
    const away = side(fixture.awayClubId);
    const result = simulateMatchWithTactics(home, away, fixture.seed);
    for (const { team } of [home, away]) {
      players[team.id] = updateMatchSquad(players[team.id] ?? [], team, result.events, result.playerEnergy, fixture.kickoffAt);
    }
    return { ...fixture, result };
  });
  return { ...season, fixtures, players, nextRound: round + 1 };
}
