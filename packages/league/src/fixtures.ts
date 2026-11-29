import {
  MATCH_INTERVAL_DAYS,
  MATCH_TIMEZONE,
  type Fixture,
} from "@futballion/shared";
import { selectKickoffSlots } from "./kickoff-slots";
import { createRng } from "./rng";

interface FixtureOptions {
  clubIds: readonly string[];
  leagueId: string;
  season: number;
  startDate: string;
  seed: number;
}

const MINUTE_MS = 60_000;
const MINUTES_PER_DAY = 24 * 60;
const kickoffOffsets = { "Europe/Istanbul": "+03:00" } as const;

export function generateFixtures({
  clubIds,
  leagueId,
  season,
  startDate,
  seed,
}: FixtureOptions): Fixture[] {
  if (clubIds.length < 4 || clubIds.length % 2 !== 0) {
    throw new Error("Expected an even number of club IDs (at least four).");
  }
  if (new Set(clubIds).size !== clubIds.length) {
    throw new Error("Duplicate club IDs are not allowed.");
  }

  const matchesPerRound = clubIds.length / 2;
  const { periods, capacity } = selectKickoffSlots(matchesPerRound);
  const rng = createRng(seed);
  const clubs = [...clubIds];
  for (let index = clubs.length - 1; index > 0; index--) {
    const other = Math.floor(rng() * (index + 1));
    [clubs[index], clubs[other]] = [clubs[other]!, clubs[index]!];
  }

  const fixed = clubs.pop()!;
  const roundsPerHalf = clubIds.length - 1;
  const firstHalf: [string, string][][] = [];
  for (let round = 0; round < roundsPerHalf; round++) {
    const opponent = clubs[0]!;
    // This pattern also caps venue streaks at two across the mirrored halves.
    const fixedAtHome = round === 1 || round % 3 === 2;
    const pairs: [string, string][] = [fixedAtHome ? [fixed, opponent] : [opponent, fixed]];
    for (let slot = 1; slot < matchesPerRound; slot++) {
      const left = clubs[slot]!;
      const right = clubs[clubs.length - slot]!;
      pairs.push(slot % 2 === 0 ? [left, right] : [right, left]);
    }
    firstHalf.push(pairs);
    clubs.unshift(clubs.pop()!);
  }

  const seasonStart = Date.parse(`${startDate}T00:00:00${kickoffOffsets[MATCH_TIMEZONE]}`);
  const lateClubs = new Set<string>();
  const fixtures: Fixture[] = [];
  for (let index = 0; index < roundsPerHalf * 2; index++) {
    const round = index + 1;
    const isReturn = index >= roundsPerHalf;
    const windowCounts = [0, 0, 0, 0];
    const pairs = firstHalf[index % roundsPerHalf]!;
    for (const [position, [firstHome, firstAway]] of pairs.entries()) {
      const [homeClubId, awayClubId] = isReturn ? [firstAway, firstHome] : [firstHome, firstAway];
      // İkinci güne geçen kulüp ilk güne dönemez. Geçiş iki orta turda başlar.
      const late = index > roundsPerHalf
        || (index === roundsPerHalf - 1 && position < Math.floor(matchesPerRound / 2))
        || (index === roundsPerHalf && (lateClubs.has(homeClubId) || lateClubs.has(awayClubId)));
      if (index === roundsPerHalf - 1 && late) {
        lateClubs.add(homeClubId);
        lateClubs.add(awayClubId);
      }
      const period = (position + Number(isReturn)) % 2;
      const window = Number(late) * 2 + period;
      const used = windowCounts[window]!;
      windowCounts[window] = used + 1;
      const minute = periods[period]![Math.floor(used / capacity)]!;
      const days = index * MATCH_INTERVAL_DAYS + Number(late);
      const kickoffAt = new Date(seasonStart + (days * MINUTES_PER_DAY + minute) * MINUTE_MS).toISOString();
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
  }
  return fixtures;
}
