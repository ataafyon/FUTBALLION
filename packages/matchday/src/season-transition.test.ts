import { ROUNDS_PER_SEASON } from "@futballion/shared";
import { generateBotClub } from "@futballion/worldgen";
import { describe, expect, it } from "vitest";
import { createLocalSeason, playRound, startNextLocalSeason } from "./index";

const { club: userClub, players: userPlayers } = generateBotClub({
  id: "user", worldId: "demo", leagueId: "demo", seed: 12, startingBudget: 0,
});
const opening = createLocalSeason({ userClub, userPlayers, seed: 42, startDate: "2026-12-01" });

describe("yerel sezon geçişi", () => {
  it("sezon bitmeden veya eksik sonuç varken yeni sezon açmaz", () => {
    expect(startNextLocalSeason(opening, 100)).toBe(opening);
    const missingResults = { ...opening, nextRound: ROUNDS_PER_SEASON + 1 };
    expect(startNextLocalSeason(missingResults, 100)).toBe(missingResults);
  });

  it("kadroları yaşlandırır ve sonuçları temiz 240 maçlık yeni bir sezon açar", () => {
    let finished = opening;
    for (let round = 1; round <= ROUNDS_PER_SEASON; round++) finished = playRound(finished, round);

    const next = startNextLocalSeason(finished, 100);
    expect(next).toEqual(startNextLocalSeason(finished, 100));
    expect(next).toMatchObject({ season: 2, nextRound: 1, leagueId: finished.leagueId, seed: 100 });
    expect(next.clubs).toEqual(finished.clubs);
    for (const [id, squad] of Object.entries(finished.players)) {
      expect(next.players[id]).toEqual(squad.map((player) => ({ ...player, age: player.age + 1 })));
    }
    expect(next.fixtures).toHaveLength(240);
    const oldIds = new Set(finished.fixtures.map((fixture) => fixture.id));
    expect(next.fixtures.every((fixture) => fixture.result === null && fixture.season === 2 && !oldIds.has(fixture.id))).toBe(true);
    expect(finished.fixtures.every((fixture) => fixture.result !== null)).toBe(true);
    expect(next.fixtures[0]?.kickoffAt).toBe("2027-01-31T07:00:00.000Z");
    const legacy = {
      ...finished,
      fixtures: finished.fixtures.map((fixture) => ({
        ...fixture,
        kickoffAt: new Date(Date.parse("2026-12-01T18:00:00Z") + (fixture.round - 1) * 172_800_000).toISOString(),
      })),
    };
    expect(startNextLocalSeason(legacy, 100).fixtures[0]?.kickoffAt).toBe("2027-01-30T07:00:00.000Z");
    expect(playRound(next, 1).nextRound).toBe(2);
  });
});
