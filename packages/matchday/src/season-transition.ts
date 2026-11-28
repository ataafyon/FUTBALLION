import { ageSquad, generateFixtures } from "@futballion/league";
import { MATCH_INTERVAL_DAYS, ROUNDS_PER_SEASON } from "@futballion/shared";
import type { LocalSeason } from "./index";

export function startNextLocalSeason(season: LocalSeason, seed: number): LocalSeason {
  const finalFixture = season.fixtures.find((fixture) => fixture.round === ROUNDS_PER_SEASON);
  if (!finalFixture || season.nextRound <= ROUNDS_PER_SEASON || season.fixtures.some((fixture) => !fixture.result)) {
    return season;
  }

  const kickoff = new Date(finalFixture.kickoffAt);
  kickoff.setUTCDate(kickoff.getUTCDate() + MATCH_INTERVAL_DAYS);
  const seasonNumber = season.season + 1;

  return {
    ...season,
    seed,
    season: seasonNumber,
    nextRound: 1,
    players: Object.fromEntries(Object.entries(season.players).map(([id, squad]) => [id, ageSquad(squad)])),
    fixtures: generateFixtures({
      clubIds: season.clubs.map((club) => club.id),
      leagueId: season.leagueId,
      season: seasonNumber,
      startDate: kickoff.toISOString().slice(0, 10),
      seed,
    }),
  };
}
