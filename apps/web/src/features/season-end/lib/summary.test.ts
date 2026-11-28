import { createLocalSeason } from "@futballion/matchday";
import { ROUNDS_PER_SEASON } from "@futballion/shared";
import { generateBotClub } from "@futballion/worldgen";
import { describe, expect, it } from "vitest";
import { getSeasonSummary } from "./summary";

const { club: userClub, players: userPlayers } = generateBotClub({
  id: "user", worldId: "demo", leagueId: "demo", seed: 12, startingBudget: 0,
});
const opening = createLocalSeason({ userClub, userPlayers, seed: 42 });

describe("sezon sonu özeti", () => {
  it("sezon tamamlanmadan final tablosu çıkarmaz", () => {
    expect(getSeasonSummary(opening)).toBeNull();
    expect(getSeasonSummary({ ...opening, nextRound: ROUNDS_PER_SEASON + 1 })).toBeNull();
  });

  it("şampiyonu, ilk ve son üç takımı ve ödüllerdeki eşitlikleri gösterir", () => {
    const [first, second] = userPlayers;
    const summary = getSeasonSummary({
      ...opening,
      nextRound: ROUNDS_PER_SEASON + 1,
      fixtures: opening.fixtures.map((fixture) => {
        const homeWon = fixture.homeClubId === userClub.id;
        const awayWon = fixture.awayClubId === userClub.id;
        return {
          ...fixture,
          result: {
            homeTeamId: fixture.homeClubId,
            awayTeamId: fixture.awayClubId,
            homeGoals: homeWon ? 2 : 0,
            awayGoals: awayWon ? 2 : 0,
            events: homeWon || awayWon ? [
              { type: "goal", playerId: first!.id, teamId: userClub.id, minute: 10 },
              { type: "goal", playerId: second!.id, teamId: userClub.id, minute: 20 },
              { type: "chance", playerId: first!.id, teamId: userClub.id, minute: 30 },
            ] : [],
          },
        };
      }),
    });

    expect(summary?.table).toHaveLength(16);
    expect(summary?.champion).toMatchObject({ clubId: userClub.id, points: 90, position: 1 });
    expect(summary?.userRow).toEqual(summary?.champion);
    expect(summary?.promoted.map((row) => row.position)).toEqual([1, 2, 3]);
    expect(summary?.bottom.map((row) => row.position)).toEqual([14, 15, 16]);
    expect(summary?.topScorers).toEqual([
      { id: first!.id, name: `${first!.firstName} ${first!.lastName}`, goals: 30 },
      { id: second!.id, name: `${second!.firstName} ${second!.lastName}`, goals: 30 },
    ]);
    expect(summary?.bestDefenses.map((row) => row.clubId)).toEqual([userClub.id]);
  });
});
