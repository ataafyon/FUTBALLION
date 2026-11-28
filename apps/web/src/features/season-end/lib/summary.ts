import { calculateStandings } from "@futballion/league";
import type { LocalSeason } from "@futballion/matchday";
import { PROMOTION_RELEGATION_SPOTS, ROUNDS_PER_SEASON } from "@futballion/shared";

export function getSeasonSummary(season: LocalSeason) {
  if (season.nextRound <= ROUNDS_PER_SEASON || season.fixtures.some((fixture) => !fixture.result)) return null;

  const table = calculateStandings(season.clubs.map((club) => club.id), season.fixtures).map((row, index) => ({
    ...row,
    position: index + 1,
    club: season.clubs.find((club) => club.id === row.clubId)!,
  }));
  const champion = table[0];
  if (!champion) return null;

  const goals = new Map<string, number>();
  for (const fixture of season.fixtures) {
    for (const event of fixture.result?.events ?? []) {
      if (event.type === "goal" && event.playerId) {
        goals.set(event.playerId, (goals.get(event.playerId) ?? 0) + 1);
      }
    }
  }
  const scorers = Object.values(season.players).flat().map((player) => ({
    id: player.id,
    name: `${player.firstName} ${player.lastName}`,
    goals: goals.get(player.id) ?? 0,
  }));
  const mostGoals = Math.max(0, ...scorers.map((player) => player.goals));
  const fewestConceded = Math.min(...table.map((row) => row.goalsAgainst));
  const userRow = table.find((row) => row.club.isUser);

  return {
    table,
    champion,
    userRow,
    promoted: table.slice(0, PROMOTION_RELEGATION_SPOTS),
    bottom: table.slice(-PROMOTION_RELEGATION_SPOTS),
    topScorers: scorers.filter((player) => mostGoals > 0 && player.goals === mostGoals),
    bestDefenses: table.filter((row) => row.goalsAgainst === fewestConceded),
  };
}
