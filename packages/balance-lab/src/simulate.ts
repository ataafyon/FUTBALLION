import { chooseTactic } from "@futballion/bot-manager";
import { createRng, POSITION_WEIGHTS, teamStrength } from "@futballion/engine";
import { calculateStandings, generateFixtures } from "@futballion/league";
import { buildMatchTeam, playRound, startNextLocalSeason, type LocalSeason } from "@futballion/matchday";
import {
  CLUBS_PER_LEAGUE, FACILITY_MIN_LEVEL, ROUNDS_PER_SEASON, STARTING_ATTRIBUTE,
  type Player, type Tactic,
} from "@futballion/shared";
import { applyTraining } from "@futballion/training";
import { generateBotClub } from "@futballion/worldgen";

function nextSeed(rng: () => number): number {
  return Math.floor(rng() * 0x100000000);
}

function createSeason(seed: number): LocalSeason {
  const leagueId = "denge-ligi";
  const rng = createRng(seed);
  const usedNames = new Set<string>();
  const players: LocalSeason["players"] = {};
  const clubs = Array.from({ length: CLUBS_PER_LEAGUE }, (_, index) => {
    const id = `denge-kulubu-${index + 1}`;
    const bot = generateBotClub({
      id, leagueId, worldId: "denge-dunyasi", seed: nextSeed(rng), usedNames, startingBudget: 0,
    });
    const { name, shortName, crest } = bot.club;
    usedNames.add(name);
    players[id] = bot.players;
    return { id, name, shortName, crest, isUser: false };
  });
  const fixtures = generateFixtures({
    clubIds: clubs.map(({ id }) => id), leagueId, season: 1,
    startDate: "2026-12-01", seed: nextSeed(rng),
  });
  return { version: 1, seed, season: 1, leagueId, clubs, players, fixtures, nextRound: 1 };
}

function tacticsForRound(
  season: LocalSeason, round: number, strengths: ReadonlyMap<string, number>, rng: () => number,
) {
  const tactics: Record<string, Tactic> = {};
  for (const { homeClubId, awayClubId } of season.fixtures.filter((fixture) => fixture.round === round)) {
    for (const [clubId, opponentId] of [[homeClubId, awayClubId], [awayClubId, homeClubId]] as const) {
      tactics[clubId] = {
        clubId, formation: "4-4-2", startingEleven: [], substitutes: [],
        instructions: chooseTactic(strengths.get(clubId)!, strengths.get(opponentId)!, nextSeed(rng)),
      };
    }
  }
  return tactics;
}

// Pozisyon ağırlıklarını korur, küçük değişimlerin yuvarlanarak kaybolmasını önler.
function attributeScore(player: Player): number {
  return POSITION_WEIGHTS[player.position].reduce(
    (sum, [key, weight]) => sum + player.attributes[key] * weight, 0,
  );
}

export function simulateSeason(seed: number) {
  const rng = createRng(seed);
  let season = createSeason(nextSeed(rng));
  const matches = [];
  for (let round = 1; round <= ROUNDS_PER_SEASON; round++) {
    const minutes = new Map<string, number>();
    const unavailable = new Set<string>();
    const strengths = new Map<string, number>();
    for (const club of season.clubs) {
      const squad = season.players[club.id]!;
      // Bot talimatları dizilişi ve ilk 11'i değiştirmez.
      const { team } = buildMatchTeam(club, squad);
      const { attack, defense } = teamStrength(team);
      strengths.set(club.id, (attack + defense) / 2);
      for (const player of team.lineup) minutes.set(player.id, 90);
      for (const player of squad) {
        if (player.injury) unavailable.add(player.id);
      }
    }

    const tactics = tacticsForRound(season, round, strengths, rng);
    season = playRound({ ...season, tactics }, round);
    for (const fixture of season.fixtures) {
      if (fixture.round !== round || !fixture.result) continue;
      matches.push({
        result: fixture.result,
        homeStyle: tactics[fixture.homeClubId]!.instructions.style,
        awayStyle: tactics[fixture.awayClubId]!.instructions.style,
      });
      for (const { type, minute, playerId } of fixture.result.events) {
        if (type === "red" || type === "injury") {
          if (playerId && minutes.has(playerId)) minutes.set(playerId, minute);
        }
      }
    }

    const players = Object.fromEntries(Object.entries(season.players).map(([id, squad]) => [
      id, squad.map((player) => {
        if (player.injury || unavailable.has(player.id)) return player;
        const { attributes, condition } = applyTraining(player, {
          intensity: "medium", focus: "physical", trainingGroundLevel: FACILITY_MIN_LEVEL,
          minutesPlayed: minutes.get(player.id) ?? 0, seed: nextSeed(rng),
          session: { duration: 90, second: false },
        });
        return { ...player, attributes, condition };
      }),
    ]));
    season = { ...season, players };
  }

  const nextSeason = startNextLocalSeason(season, nextSeed(rng));
  return {
    matches,
    standings: calculateStandings(season.clubs.map(({ id }) => id), season.fixtures),
    development: Object.entries(nextSeason.players).flatMap(([id, squad]) => squad.map((player, index) => ({
      age: season.players[id]![index]!.age,
      change: attributeScore(player) - STARTING_ATTRIBUTE,
    }))),
  };
}
