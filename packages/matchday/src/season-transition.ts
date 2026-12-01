import { createRng } from "@futballion/engine";
import { ageSquad, generateFixtures } from "@futballion/league";
import { ATTRIBUTE_GROUPS, ATTRIBUTE_MIN, MATCH_INTERVAL_DAYS, type Player, MATCH_TIMEZONE, ROUNDS_PER_SEASON } from "@futballion/shared";
import type { LocalSeason } from "./index";

export function declineWithAge(player: Player, seed: number): Player {
  if (player.age < 31) return player;
  let playerSeed = seed;
  for (const char of player.id) playerSeed = Math.imul(playerSeed ^ char.charCodeAt(0), 16777619);
  const random = createRng(playerSeed);
  const attributes = { ...player.attributes };
  for (const [group, { attributes: keys }] of Object.entries(ATTRIBUTE_GROUPS)) {
    if (group !== "physical" && player.age < 33) continue;
    for (const key of keys) {
      const drop = 1 + Math.floor(random() * (group === "physical" ? 3 : 2));
      attributes[key] = Math.max(ATTRIBUTE_MIN, attributes[key] - drop);
    }
  }
  return { ...player, attributes };
}

export function startNextLocalSeason(season: LocalSeason, seed: number): LocalSeason {
  const finalKickoff = Math.max(...season.fixtures.filter(({ round }) => round === ROUNDS_PER_SEASON)
    .map(({ kickoffAt }) => Date.parse(kickoffAt)));
  if (!Number.isFinite(finalKickoff) || season.nextRound <= ROUNDS_PER_SEASON || season.fixtures.some((fixture) => !fixture.result)) {
    return season;
  }

  const startDate = new Intl.DateTimeFormat("sv-SE", { timeZone: MATCH_TIMEZONE }).format(new Date(finalKickoff));
  const kickoff = new Date(startDate);
  kickoff.setUTCDate(kickoff.getUTCDate() + MATCH_INTERVAL_DAYS);
  const seasonNumber = season.season + 1;

  return {
    ...season,
    seed,
    season: seasonNumber,
    nextRound: 1,
    players: Object.fromEntries(Object.entries(season.players).map(([id, squad]) => [id, ageSquad(squad).map((player) => declineWithAge(player, seed))])),
    fixtures: generateFixtures({
      clubIds: season.clubs.map((club) => club.id),
      leagueId: season.leagueId,
      season: seasonNumber,
      startDate: kickoff.toISOString().slice(0, 10),
      seed,
    }),
  };
}
