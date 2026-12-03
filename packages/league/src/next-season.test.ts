import { CLUBS_PER_LEAGUE, ROUNDS_PER_SEASON } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { nextSeasonStartDate, planNextSeasonFixtures } from "./next-season";

const clubLeagues = ["a", "b"].flatMap((leagueId) => Array.from({ length: CLUBS_PER_LEAGUE }, (_, index) => ({
  clubId: `${leagueId}-${index}`,
  leagueId,
})));

describe("yeni sezon", () => {
  it("son maç gününden 4 gün sonra başlar", () => {
    expect(nextSeasonStartDate(new Date("2026-12-20T18:00:00Z"))).toBe("2026-12-24");
    // İstanbul'da gece yarısını geçen saat ertesi güne sayılır.
    expect(nextSeasonStartDate(new Date("2026-12-20T21:30:00Z"))).toBe("2026-12-25");
  });

  it("her lig yalnızca kendi kulüpleriyle tam bir sezon oynar", () => {
    const fixtures = planNextSeasonFixtures({ clubLeagues, season: 2, startDate: "2026-12-24", seed: 7 });
    expect(fixtures).toHaveLength(2 * CLUBS_PER_LEAGUE * (CLUBS_PER_LEAGUE - 1));
    for (const fixture of fixtures) {
      expect(fixture.season).toBe(2);
      expect(fixture.homeClubId.startsWith(`${fixture.leagueId}-`)).toBe(true);
      expect(fixture.awayClubId.startsWith(`${fixture.leagueId}-`)).toBe(true);
      expect(fixture.round).toBeGreaterThanOrEqual(1);
      expect(fixture.round).toBeLessThanOrEqual(ROUNDS_PER_SEASON);
    }
    for (const { clubId } of clubLeagues) {
      expect(fixtures.filter((f) => f.homeClubId === clubId || f.awayClubId === clubId)).toHaveLength(ROUNDS_PER_SEASON);
    }
  });

  it("aynı girdiyle aynı fikstürü üretir; satır sırası sonucu değiştirmez", () => {
    const first = planNextSeasonFixtures({ clubLeagues, season: 2, startDate: "2026-12-24", seed: 7 });
    const shuffled = planNextSeasonFixtures({ clubLeagues: [...clubLeagues].reverse(), season: 2, startDate: "2026-12-24", seed: 7 });
    expect(shuffled).toEqual(first);
  });
});
