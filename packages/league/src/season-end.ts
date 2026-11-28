import {
  CLUBS_PER_LEAGUE,
  PROMOTION_RELEGATION_SPOTS,
  type LeagueTier,
  type StandingRow,
  type World,
} from "@futballion/shared";
import { generateFixtures } from "./fixtures";
import { createRng } from "./rng";

const tiers = [1, 2, 3] as const;

type StandingsByTier = Readonly<Record<LeagueTier, readonly Pick<StandingRow, "clubId">[]>>;

/** Puan tabloları calculateStandings çıktısı gibi en iyiden en kötüye sıralanır. */
export function promotionRelegation(standingsByTier: StandingsByTier) {
  const clubIdsByTier: Record<LeagueTier, string[]> = { 1: [], 2: [], 3: [] };
  const seenClubIds = new Set<string>();

  for (const tier of tiers) {
    const standings = standingsByTier[tier];
    if (standings.length !== CLUBS_PER_LEAGUE) {
      throw new Error(`Her ligde ${CLUBS_PER_LEAGUE} kulüp olmalı.`);
    }
    for (const [index, { clubId }] of standings.entries()) {
      if (seenClubIds.has(clubId)) {
        throw new Error("Bir kulüp puan tablolarında yalnızca bir kez yer alabilir.");
      }
      seenClubIds.add(clubId);

      let nextTier: LeagueTier = tier;
      if (tier !== 1 && index < PROMOTION_RELEGATION_SPOTS) {
        nextTier = tier === 2 ? 1 : 2;
      } else if (tier !== 3 && index >= CLUBS_PER_LEAGUE - PROMOTION_RELEGATION_SPOTS) {
        nextTier = tier === 1 ? 2 : 3;
      }
      clubIdsByTier[nextTier].push(clubId);
    }
  }

  return { championClubId: standingsByTier[1][0]!.clubId, clubIdsByTier };
}

export function ageSquad<T extends { age: number }>(players: readonly T[]): T[] {
  return players.map((player) => ({ ...player, age: player.age + 1 }));
}

interface NewSeasonOptions<T> {
  standingsByTier: StandingsByTier;
  players: readonly T[];
  /** İstanbul saatine göre ilk maç günü (YYYY-MM-DD). */
  startDate: string;
  seed: number;
}

export function startNewSeason<T extends { age: number }>(
  world: Readonly<Omit<World, "leagueIds"> & { leagueIds: readonly string[] }>,
  { standingsByTier, players, startDate, seed }: NewSeasonOptions<T>,
) {
  const leagueIds = [...world.leagueIds];
  if (leagueIds.length !== tiers.length || new Set(leagueIds).size !== tiers.length) {
    throw new Error("Dünyada kademe sırasıyla üç farklı lig olmalı.");
  }
  const { championClubId, clubIdsByTier } = promotionRelegation(standingsByTier);
  const seasonNumber = world.seasonNumber + 1;
  const rng = createRng(seed);
  const fixtures = tiers.flatMap((tier) => generateFixtures({
    leagueId: leagueIds[tier - 1]!,
    clubIds: clubIdsByTier[tier],
    season: seasonNumber,
    startDate,
    seed: Math.floor(rng() * 0x100000000),
  }));

  return {
    world: { ...world, leagueIds, seasonNumber },
    championClubId,
    clubIdsByTier,
    players: ageSquad(players),
    fixtures,
  };
}
