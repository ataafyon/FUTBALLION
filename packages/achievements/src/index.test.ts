import type { FacilityType, Fixture, LeagueTier } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENTS,
  evaluateAchievements,
  type AchievementContext,
  type AchievementId,
} from "./index";

const clubId = "yildizspor";
const opponentId = "cinarspor";
const emptyContext: AchievementContext = { clubId, matches: [], standings: [], facilities: {} };

function match(
  round: number,
  scored: number,
  conceded: number,
  { home = true, season = 1 }: { home?: boolean; season?: number } = {},
): Fixture {
  const homeClubId = home ? clubId : opponentId;
  const awayClubId = home ? opponentId : clubId;
  return {
    id: `${season}-${round}`,
    leagueId: "lig",
    season,
    round,
    kickoffAt: "2026-01-01T18:00:00Z",
    homeClubId,
    awayClubId,
    seed: round,
    result: {
      homeTeamId: homeClubId,
      awayTeamId: awayClubId,
      homeGoals: home ? scored : conceded,
      awayGoals: home ? conceded : scored,
      events: [],
    },
  };
}

function matches(...scores: readonly (readonly [number, number])[]): Partial<AchievementContext> {
  return { matches: scores.map(([scored, conceded], index) => match(index + 1, scored, conceded)) };
}

function repeatedMatches(count: number, scored: number, conceded: number) {
  return matches(...Array.from({ length: count }, () => [scored, conceded] as const));
}

function standings(tier: LeagueTier, position: number, completed = true): Partial<AchievementContext> {
  return {
    standings: [{
      tier,
      completed,
      rows: Array.from({ length: 16 }, (_, index) => ({
        clubId: index + 1 === position ? clubId : `club-${index}`,
      })),
    }],
  };
}

function facility(type: FacilityType, level: number): Partial<AchievementContext> {
  return { facilities: { [type]: { level, upgradeCompletesAt: null } } };
}

const cases = {
  "first-win": [matches([0, 1], [2, 1]), matches([0, 1], [1, 1])],
  "home-win": [matches([2, 1]), { matches: [match(1, 2, 1, { home: false })] }],
  "away-win": [{ matches: [match(1, 2, 1, { home: false })] }, matches([2, 1])],
  "first-draw": [matches([1, 1]), matches([2, 1])],
  "clean-sheet": [matches([0, 0]), matches([2, 1])],
  "goal-rain": [matches([5, 6]), matches([4, 0])],
  "big-win": [matches([4, 1]), matches([4, 2])],
  "ten-wins": [repeatedMatches(10, 1, 0), repeatedMatches(9, 1, 0)],
  "fifty-goals": [repeatedMatches(10, 5, 0), repeatedMatches(7, 7, 0)],
  "unbeaten-five": [
    matches([0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [0, 1]),
    matches([1, 0], [1, 0], [0, 1], [1, 0], [1, 0]),
  ],
  "win-streak-three": [repeatedMatches(3, 1, 0), matches([1, 0], [1, 1], [1, 0])],
  "clean-sheet-streak-three": [matches([1, 0], [0, 0], [1, 0]), matches([1, 0], [1, 1], [1, 0])],
  champion: [standings(1, 1), standings(2, 1)],
  survivor: [standings(2, 13), standings(2, 14)],
  promoted: [standings(3, 3), standings(3, 4)],
  "top-tier-podium": [standings(1, 3), standings(1, 4)],
  "facility-builder": [facility("physioClinic", 2), facility("physioClinic", 1)],
  "facility-master": [facility("fanShop", 5), facility("fanShop", 4)],
  "stadium-master": [facility("stadium", 10), facility("stadium", 9)],
  "training-master": [facility("trainingGround", 5), facility("stadium", 5)],
} satisfies Record<AchievementId, [Partial<AchievementContext>, Partial<AchievementContext>]>;

describe("evaluateAchievements", () => {
  for (const { id } of ACHIEVEMENTS) {
    const [earned, unearned] = cases[id];
    it(`${id} koşul sağlanınca kazanılır`, () => {
      expect(evaluateAchievements({ ...emptyContext, ...earned })).toContain(id);
    });
    it(`${id} koşul sağlanmayınca kazanılmaz`, () => {
      expect(evaluateAchievements({ ...emptyContext, ...unearned })).not.toContain(id);
    });
  }

  it("boş geçmişte rozet vermez", () => {
    expect(evaluateAchievements(emptyContext)).toEqual([]);
  });

  it("oynanmamış maçları ve diğer kulüplerin maçlarını saymaz", () => {
    const fixtures = [
      { ...match(1, 5, 0), result: null },
      { ...match(2, 5, 0), homeClubId: "aytepespor" },
    ];
    expect(evaluateAchievements({ ...emptyContext, matches: fixtures })).toEqual([]);
  });

  it("maçları girdiyi değiştirmeden kronolojik sırada değerlendirir", () => {
    const fixtures = Object.freeze([match(3, 1, 0), match(1, 1, 0), match(2, 1, 0)]);
    expect(evaluateAchievements({ ...emptyContext, matches: fixtures })).toContain("win-streak-three");
    expect(fixtures.map(({ round }) => round)).toEqual([3, 1, 2]);
  });

  it("seriler sezon sınırını ya da eksik haftayı aşmaz", () => {
    const fixtures = [match(29, 1, 0), match(30, 1, 0), match(1, 1, 0, { season: 2 }),
      match(3, 1, 0, { season: 2 }), match(4, 1, 0, { season: 2 })];
    expect(evaluateAchievements({ ...emptyContext, matches: fixtures })).not.toContain("win-streak-three");
  });

  it("devam eden sezonda veya düşmenin olmadığı ligde ligde kalma rozeti vermez", () => {
    expect(evaluateAchievements({ ...emptyContext, ...standings(1, 1, false) })).toEqual([]);
    expect(evaluateAchievements({ ...emptyContext, ...standings(2, 13, false) })).toEqual([]);
    expect(evaluateAchievements({ ...emptyContext, ...standings(3, 13) })).toEqual([]);
  });

  it("inşaat devam ederken mevcut tesis seviyesini esas alır", () => {
    const facilities = { stadium: { level: 4, upgradeCompletesAt: "2026-01-01T18:00:00Z" } };
    expect(evaluateAchievements({ ...emptyContext, facilities })).not.toContain("facility-master");
  });
});
