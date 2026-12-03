import {
  CLUBS_PER_LEAGUE,
  PROMOTION_RELEGATION_SPOTS,
  type LeagueTier,
  type StandingRow,
  type World,
} from "@futballion/shared";
import { generateFixtures } from "./fixtures";
import { createRng } from "./rng";

type StandingsByTier = Readonly<Record<LeagueTier, readonly Pick<StandingRow, "clubId">[]>>;

function tiersOf(standingsByTier: StandingsByTier): LeagueTier[] {
  const tiers = Object.keys(standingsByTier).map(Number).sort((a, b) => a - b);
  if (tiers.length === 0 || tiers.some((tier, index) => tier !== index + 1)) {
    throw new Error("Lig kademeleri 1'den başlayıp ardışık olmalı.");
  }
  return tiers;
}

/**
 * Puan tabloları calculateStandings çıktısı gibi en iyiden en kötüye sıralanır.
 * Üst ligi olan kademede ilk 3 yükselir, alt ligi olan kademede son 3 düşer; tek ligde düşme yoktur.
 */
export function promotionRelegation(standingsByTier: StandingsByTier) {
  const tiers = tiersOf(standingsByTier);
  const bottom = tiers.length;
  const clubIdsByTier: Record<LeagueTier, string[]> = Object.fromEntries(tiers.map((tier) => [tier, []]));
  const seenClubIds = new Set<string>();

  for (const tier of tiers) {
    const standings = standingsByTier[tier]!;
    if (standings.length !== CLUBS_PER_LEAGUE) {
      throw new Error(`Her ligde ${CLUBS_PER_LEAGUE} kulüp olmalı.`);
    }
    for (const [index, { clubId }] of standings.entries()) {
      if (seenClubIds.has(clubId)) {
        throw new Error("Bir kulüp puan tablolarında yalnızca bir kez yer alabilir.");
      }
      seenClubIds.add(clubId);

      let nextTier = tier;
      if (tier > 1 && index < PROMOTION_RELEGATION_SPOTS) nextTier = tier - 1;
      else if (tier < bottom && index >= CLUBS_PER_LEAGUE - PROMOTION_RELEGATION_SPOTS) nextTier = tier + 1;
      clubIdsByTier[nextTier]!.push(clubId);
    }
  }

  return { championClubId: standingsByTier[1]![0]!.clubId, clubIdsByTier };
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
  const tiers = tiersOf(standingsByTier);
  if (leagueIds.length !== tiers.length || new Set(leagueIds).size !== tiers.length) {
    throw new Error("Dünyada her kademe için bir ayrı lig olmalı.");
  }
  const { championClubId, clubIdsByTier } = promotionRelegation(standingsByTier);
  const seasonNumber = world.seasonNumber + 1;
  const rng = createRng(seed);
  const fixtures = tiers.flatMap((tier) => generateFixtures({
    leagueId: leagueIds[tier - 1]!,
    clubIds: clubIdsByTier[tier]!,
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
