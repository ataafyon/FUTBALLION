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

  it.each([42, 43, 97])("respects local windows, rest, capacity and balance (seed %i)", (seed) => {
    const fixtures = generateFixtures({ ...options, seed });
    const blocks = new Map<string, number>();
    const start = Date.parse("2026-12-01T00:00:00+03:00");
    const inMinutes = (kickoff: string) => (Date.parse(kickoff) - start) / 60_000;
    const minuteOfDay = (kickoff: string) => inMinutes(kickoff) % 1440;
    for (const { round, kickoffAt } of fixtures) {
      const day = Math.floor(inMinutes(kickoffAt) / 1440);
      expect([2 * (round - 1), 2 * (round - 1) + 1]).toContain(day);
      const minute = minuteOfDay(kickoffAt);
      expect(minute % 15).toBe(0);
      expect((minute >= 600 && minute < 720) || (minute >= 900 && minute < 1020)).toBe(true);
      const count = (blocks.get(kickoffAt) ?? 0) + 1;
      expect(count).toBeLessThanOrEqual(2);
      blocks.set(kickoffAt, count);
    }

    for (const club of clubIds) {
      const matches = fixtures.filter(({ homeClubId, awayClubId }) => [homeClubId, awayClubId].includes(club));
      expect(matches.filter(({ kickoffAt }) => minuteOfDay(kickoffAt) < 720)).toHaveLength(15);
      const secondDay = matches.filter(({ kickoffAt }) => Math.floor(inMinutes(kickoffAt) / 1440) % 2 === 1).length;
      expect(Math.abs(secondDay - 15)).toBeLessThanOrEqual(1);
      for (let index = 1; index < matches.length; index++) {
        expect(inMinutes(matches[index]!.kickoffAt) - inMinutes(matches[index - 1]!.kickoffAt)).toBeGreaterThanOrEqual(36 * 60);
      }
    }

    const transition = fixtures.filter(({ round }) => round === 15);
    expect(new Set(transition.map(({ kickoffAt }) =>
      [Math.floor(inMinutes(kickoffAt) / 1440), minuteOfDay(kickoffAt) >= 900].join(":"),
    )).size).toBe(4);
  });

  it.each([
    [66, "06:00", 2],
    [130, "06:00", 2],
    [194, "06:00", 3],
  ])("uses fallback slots for %i clubs", (size, earliestUtc, capacity) => {
    const ids = Array.from({ length: size }, (_, index) => `large-${index}`);
    const fixtures = generateFixtures({ ...options, clubIds: ids });
    const first = fixtures.filter(({ round }) => round === 1);
    const times = first.map(({ kickoffAt }) => kickoffAt.slice(11, 16)).sort();
    expect(times[0]).toBe(earliestUtc);
    if (size === 66) {
      expect(times.every((time) => (time >= "06:00" && time < "10:00") || (time >= "11:00" && time < "15:00"))).toBe(true);
    } else {
      expect(times.some((time) => time >= "15:00")).toBe(true);
    }
    const counts = times.map((time) => times.filter((slot) => time === slot).length);
    expect(Math.max(...counts)).toBe(capacity);
  });

  it("repeats fixture order and match seeds for the same seed", () => {
    const fixtures = generateFixtures(options);
    expect(generateFixtures(options)).toEqual(fixtures);
    const other = generateFixtures({ ...options, seed: 43 });
    expect(other.map(({ id }) => id)).not.toEqual(fixtures.map(({ id }) => id));
    expect(other.map(({ seed }) => seed)).not.toEqual(fixtures.map(({ seed }) => seed));
  });

  it("rejects an incorrect club count and duplicate IDs", () => {
    expect(() => generateFixtures({ ...options, clubIds: clubIds.slice(1) })).toThrow("even number of club IDs");
    expect(() => generateFixtures({ ...options, clubIds: [...clubIds.slice(1), clubIds[1]!] }))
      .toThrow("Duplicate club IDs");
  });
});
