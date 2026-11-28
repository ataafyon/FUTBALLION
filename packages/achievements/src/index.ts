import {
  CLUBS_PER_LEAGUE,
  FACILITY_MAX_LEVEL,
  PROMOTION_RELEGATION_SPOTS,
  type Club,
  type Fixture,
  type LeagueTier,
  type StandingRow,
} from "@futballion/shared";
import { ACHIEVEMENTS, type AchievementId } from "./definitions";

export { ACHIEVEMENTS, type AchievementId, type AchievementRarity } from "./definitions";

export interface AchievementStandings {
  tier: LeagueTier;
  completed: boolean;
  /** Bir sezona ait, lig kurallarına göre en iyiden en kötüye sıralanmış tablo. */
  rows: readonly Pick<StandingRow, "clubId">[];
}

export interface AchievementContext {
  clubId: string;
  /** Kulübün erişilebilen lig maçı geçmişi. */
  matches: readonly Fixture[];
  standings: readonly AchievementStandings[];
  facilities: Readonly<Partial<Club["facilities"]>>;
}

interface ClubMatch {
  leagueId: string;
  season: number;
  round: number;
  home: boolean;
  scored: number;
  conceded: number;
}

function hasStreak(
  matches: readonly ClubMatch[],
  length: number,
  qualifies: (match: ClubMatch) => boolean,
): boolean {
  let streak = 0;
  let previous: ClubMatch | undefined;
  for (const match of matches) {
    const consecutive = previous?.season === match.season
      && previous.leagueId === match.leagueId
      && previous.round + 1 === match.round;
    if (!consecutive) streak = 0;
    streak = qualifies(match) ? streak + 1 : 0;
    if (streak >= length) return true;
    previous = match;
  }
  return false;
}

/** Verilen geçmişten kazanılan rozetleri tanım sırasıyla döndürür. */
export function evaluateAchievements(context: AchievementContext): AchievementId[] {
  const { clubId, facilities, standings } = context;
  const matches: ClubMatch[] = [];
  for (const { leagueId, season, round, homeClubId, awayClubId, result } of context.matches) {
    const home = homeClubId === clubId;
    if (!result || (!home && awayClubId !== clubId)) continue;
    matches.push({
      leagueId, season, round, home,
      scored: home ? result.homeGoals : result.awayGoals,
      conceded: home ? result.awayGoals : result.homeGoals,
    });
  }
  matches.sort((a, b) => a.season - b.season || a.round - b.round);

  const isWin = ({ scored, conceded }: ClubMatch) => scored > conceded;
  const isCleanSheet = ({ conceded }: ClubMatch) => conceded === 0;
  const wins = matches.filter(isWin);
  const finalPositions = standings.flatMap(({ tier, completed, rows }) => {
    if (!completed || rows.length !== CLUBS_PER_LEAGUE) return [];
    const index = rows.findIndex((row) => row.clubId === clubId);
    return index < 0 ? [] : [{ tier, position: index + 1 }];
  });
  const topTierFinish = (position: number) =>
    finalPositions.some((finish) => finish.tier === 1 && finish.position <= position);
  const facilityLevels = Object.values(facilities).map(({ level }) => level);

  const earned: Record<AchievementId, boolean> = {
    "first-win": wins.length >= 1,
    "home-win": wins.some(({ home }) => home),
    "away-win": wins.some(({ home }) => !home),
    "first-draw": matches.some(({ scored, conceded }) => scored === conceded),
    "clean-sheet": matches.some(isCleanSheet),
    "goal-rain": matches.some(({ scored }) => scored >= 5),
    "big-win": matches.some(({ scored, conceded }) => scored - conceded >= 3),
    "ten-wins": wins.length >= 10,
    "fifty-goals": matches.reduce((total, { scored }) => total + scored, 0) >= 50,
    "unbeaten-five": hasStreak(matches, 5, ({ scored, conceded }) => scored >= conceded),
    "win-streak-three": hasStreak(matches, 3, isWin),
    "clean-sheet-streak-three": hasStreak(matches, 3, isCleanSheet),
    champion: topTierFinish(1),
    survivor: finalPositions.some(({ tier, position }) =>
      tier < 3 && position === CLUBS_PER_LEAGUE - PROMOTION_RELEGATION_SPOTS),
    promoted: finalPositions.some(({ tier, position }) =>
      tier > 1 && position <= PROMOTION_RELEGATION_SPOTS),
    "top-tier-podium": topTierFinish(3),
    "facility-builder": facilityLevels.some((level) => level >= 2),
    "facility-master": facilityLevels.some((level) => level >= 5),
    "stadium-master": (facilities.stadium?.level ?? 0) >= FACILITY_MAX_LEVEL,
    "training-master": (facilities.trainingGround?.level ?? 0) >= 5,
  };

  return ACHIEVEMENTS.filter(({ id }) => earned[id]).map(({ id }) => id);
}
