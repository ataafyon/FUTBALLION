import { describe, expect, it } from "vitest";
import { generateFixtures } from "./index";

const clubIds = Array.from({ length: 16 }, (_, index) => `club-${index}`);
const options = { clubIds, leagueId: "league", season: 2, startDate: "2026-12-01", seed: 42 };

describe("generateFixtures", () => {
  it("plays each club once per round across 240 fixtures", () => {
    const fixtures = generateFixtures(options);
    expect(fixtures).toHaveLength(240);
    expect(new Set(fixtures.map(({ round }) => round)).size).toBe(30);
    expect(new Set(fixtures.map(({ id }) => id)).size).toBe(240);

    for (let round = 1; round <= 30; round++) {
      const matches = fixtures.filter((fixture) => fixture.round === round);
      expect(matches.flatMap(({ homeClubId, awayClubId }) => [homeClubId, awayClubId]).sort())
        .toEqual([...clubIds].sort());
      for (const match of matches) {
        expect(match.id).toBe(`league-s2-r${round}-${match.homeClubId}-${match.awayClubId}`);
        expect(match.result).toBeNull();
      }
    }
  });

  it("mirrors all pairs and balances venue streaks across the season", () => {
    const fixtures = generateFixtures(options);
    const firstHalf = fixtures.filter(({ round }) => round <= 15);
    expect(new Set(firstHalf.map(({ homeClubId, awayClubId }) =>
      [homeClubId, awayClubId].sort().join(":"),
    )).size).toBe(120);
    for (const { round, homeClubId, awayClubId } of firstHalf) {
      expect(fixtures).toContainEqual(expect.objectContaining({
        round: round + 15, homeClubId: awayClubId, awayClubId: homeClubId,
      }));
    }
    for (const clubId of clubIds) {
      const venues = fixtures
        .filter(({ homeClubId, awayClubId }) => homeClubId === clubId || awayClubId === clubId)
        .map(({ homeClubId }) => homeClubId === clubId ? "H" : "A");
      expect(venues.filter((venue) => venue === "H")).toHaveLength(15);
      expect(venues.filter((venue) => venue === "A")).toHaveLength(15);
      expect(venues.join("")).not.toMatch(/HHH|AAA/);
    }
  });

  it("schedules every round two days apart at 18:00 UTC", () => {
    const fixtures = generateFixtures(options);
    const start = Date.parse("2026-12-01T18:00:00.000Z");
    for (const { round, kickoffAt } of fixtures) {
      expect(kickoffAt).toBe(new Date(start + (round - 1) * 172_800_000).toISOString());
    }
  });

  it("repeats fixture order and match seeds for the same seed", () => {
    const fixtures = generateFixtures(options);
    expect(generateFixtures(options)).toEqual(fixtures);
    const other = generateFixtures({ ...options, seed: 43 });
    expect(other.map(({ id }) => id)).not.toEqual(fixtures.map(({ id }) => id));
    expect(other.map(({ seed }) => seed)).not.toEqual(fixtures.map(({ seed }) => seed));
  });

  it("rejects an incorrect club count and duplicate IDs", () => {
    expect(() => generateFixtures({ ...options, clubIds: clubIds.slice(1) })).toThrow("16 club IDs");
    expect(() => generateFixtures({ ...options, clubIds: [...clubIds.slice(1), clubIds[1]!] }))
      .toThrow("Duplicate club IDs");
  });
});
