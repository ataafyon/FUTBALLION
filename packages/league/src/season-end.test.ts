import { describe, expect, it } from "vitest";
import { ageSquad, promotionRelegation, startNewSeason } from "./season-end";

function standings(tier: number) {
  return Array.from({ length: 16 }, (_, index) => ({ clubId: `club-${tier}-${index + 1}` }));
}

const tables = { 1: standings(1), 2: standings(2), 3: standings(3) };
const ids = (rows: readonly { clubId: string }[]) => rows.map(({ clubId }) => clubId);
const world = {
  id: "world",
  name: "Deneme Dünyası",
  inviteCode: "test",
  createdAt: "2026-10-01",
  seasonNumber: 4,
  leagueIds: ["league-1", "league-2", "league-3"],
};
const options = {
  standingsByTier: tables,
  players: [{ id: "player-1", clubId: "club-2-1", age: 34 }],
  startDate: "2026-12-01",
  seed: 41,
};

describe("promotionRelegation", () => {
  it("moves three clubs each way between tiers and preserves all 48 clubs", () => {
    const { championClubId, clubIdsByTier } = promotionRelegation(tables);

    expect(clubIdsByTier).toEqual({
      1: ids([...tables[1].slice(0, 13), ...tables[2].slice(0, 3)]),
      2: ids([...tables[1].slice(13), ...tables[2].slice(3, 13), ...tables[3].slice(0, 3)]),
      3: ids([...tables[2].slice(13), ...tables[3].slice(3)]),
    });
    expect(new Set(Object.values(clubIdsByTier).flat()).size).toBe(48);
    expect(championClubId).toBe("club-1-1");
  });

  it("uses the supplied top-tier rank to identify the world champion", () => {
    const firstTier = [...tables[1]].reverse();
    expect(promotionRelegation({ ...tables, 1: firstTier }).championClubId).toBe("club-1-16");
  });

  it("rejects an incomplete table or a club listed in two tiers", () => {
    expect(() => promotionRelegation({ ...tables, 1: tables[1].slice(1) })).toThrow();
    expect(() => promotionRelegation({ ...tables, 2: tables[1] })).toThrow();
  });
});

describe("ageSquad", () => {
  it("adds one year to every player and preserves their clubs", () => {
    const players = [
      Object.freeze({ id: "young", clubId: "club-1-1", age: 17 }),
      Object.freeze({ id: "older", clubId: "club-1-1", age: 35 }),
    ];
    expect(ageSquad(players)).toEqual([{ ...players[0], age: 18 }, { ...players[1], age: 36 }]);
    expect(players.map(({ age }) => age)).toEqual([17, 35]);
  });
});

describe("startNewSeason", () => {
  it("ages the squads and creates a fresh calendar with the new tier memberships", () => {
    const next = startNewSeason(world, options);
    expect(next.world).toEqual({ ...world, seasonNumber: 5 });
    expect(world.seasonNumber).toBe(4);
    expect(next.championClubId).toBe("club-1-1");
    expect(next.players).toEqual([{ ...options.players[0], age: 35 }]);
    expect(next.fixtures).toHaveLength(720);

    for (const tier of [1, 2, 3] as const) {
      const fixtures = next.fixtures.filter(({ leagueId }) => leagueId === world.leagueIds[tier - 1]);
      expect(fixtures).toHaveLength(240);
      expect(fixtures[0]?.kickoffAt).toBe("2026-12-01T07:00:00.000Z");
      expect(fixtures.every(({ season, result }) => season === 5 && result === null)).toBe(true);
      const scheduledClubs = new Set(fixtures.flatMap(({ homeClubId, awayClubId }) => [
        homeClubId, awayClubId,
      ]));
      expect(scheduledClubs).toEqual(new Set(next.clubIdsByTier[tier]));
    }
    expect(startNewSeason(world, options)).toEqual(next);
  });

  it("rejects a world with duplicate league IDs", () => {
    expect(() => startNewSeason({ ...world, leagueIds: ["a", "a", "b"] }, options)).toThrow();
  });
});
