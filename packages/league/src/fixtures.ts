import {
  CLUBS_PER_LEAGUE,
  MATCH_INTERVAL_DAYS,
  MATCH_KICKOFF_TIME,
  MATCH_TIMEZONE,
  ROUNDS_PER_SEASON,
  type Fixture,
} from "@futballion/shared";
import { createRng } from "./rng";

interface FixtureOptions {
  clubIds: readonly string[];
  leagueId: string;
  season: number;
  startDate: string;
  seed: number;
}

const kickoffOffsets = { "Europe/Istanbul": "+03:00" } as const;

export function generateFixtures({
  clubIds,
  leagueId,
  season,
  startDate,
  seed,
}: FixtureOptions): Fixture[] {
  if (clubIds.length !== CLUBS_PER_LEAGUE) {
    throw new Error(`Expected exactly ${CLUBS_PER_LEAGUE} club IDs.`);
  }
  if (new Set(clubIds).size !== CLUBS_PER_LEAGUE) {
    throw new Error("Duplicate club IDs are not allowed.");
  }

  const rng = createRng(seed);
  const clubs = [...clubIds];
  for (let index = clubs.length - 1; index > 0; index--) {
    const other = Math.floor(rng() * (index + 1));
    [clubs[index], clubs[other]] = [clubs[other]!, clubs[index]!];
  }

  const fixed = clubs.pop()!;
  const roundsPerHalf = ROUNDS_PER_SEASON / 2;
  const firstHalf: [string, string][][] = [];
  for (let round = 0; round < roundsPerHalf; round++) {
    const opponent = clubs[0]!;
    // This pattern also caps venue streaks at two across the mirrored halves.
    const fixedAtHome = round === 1 || round % 3 === 2;
    const pairs: [string, string][] = [fixedAtHome ? [fixed, opponent] : [opponent, fixed]];
    for (let slot = 1; slot < CLUBS_PER_LEAGUE / 2; slot++) {
      const left = clubs[slot]!;
      const right = clubs[clubs.length - slot]!;
      pairs.push(slot % 2 === 0 ? [left, right] : [right, left]);
    }
    firstHalf.push(pairs);
    clubs.unshift(clubs.pop()!);
  }

  const kickoff = new Date(`${startDate}T${MATCH_KICKOFF_TIME}:00${kickoffOffsets[MATCH_TIMEZONE]}`);
  const fixtures: Fixture[] = [];
  for (let index = 0; index < ROUNDS_PER_SEASON; index++) {
    const round = index + 1;
    const kickoffAt = kickoff.toISOString();
    for (const [firstHome, firstAway] of firstHalf[index % roundsPerHalf]!) {
      const [homeClubId, awayClubId] = index < roundsPerHalf
        ? [firstHome, firstAway]
        : [firstAway, firstHome];
      fixtures.push({
        id: `${leagueId}-s${season}-r${round}-${homeClubId}-${awayClubId}`,
        leagueId,
        season,
        round,
        kickoffAt,
        homeClubId,
        awayClubId,
        seed: Math.floor(rng() * 0x100000000),
        result: null,
      });
    }
    kickoff.setUTCDate(kickoff.getUTCDate() + MATCH_INTERVAL_DAYS);
  }
  return fixtures;
}
