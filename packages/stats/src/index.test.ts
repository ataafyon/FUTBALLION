import { describe, expect, it } from "vitest";
import type { Fixture, MatchEvent } from "../../shared/src/index";
import { cardTable, teamStats, topScorers } from "./index";

function fixture(
  round: number,
  homeClubId: string,
  awayClubId: string,
  score: readonly [number, number] | null,
  events: MatchEvent[] = [],
  season = 1,
): Fixture {
  return {
    id: `${season}-${round}`,
    leagueId: "league",
    season,
    round,
    kickoffAt: "2026-11-28T18:00:00Z",
    homeClubId,
    awayClubId,
    seed: round,
    result: score === null ? null : {
      homeTeamId: "home",
      awayTeamId: "away",
      homeGoals: score[0],
      awayGoals: score[1],
      events,
    },
  };
}

describe("topScorers", () => {
  it("counts attributed goals by player and club and applies the limit after sorting", () => {
    const fixtures = [
      fixture(1, "a", "b", [2, 2], [
        { minute: 1, type: "goal", teamId: "home", playerId: "p2" },
        { minute: 2, type: "goal", teamId: "home" },
        { minute: 3, type: "goal", teamId: "away", playerId: "p1" },
        { minute: 4, type: "goal", teamId: "away", playerId: "p1" },
        { minute: 5, type: "chance", teamId: "home", playerId: "p2" },
        { minute: 6, type: "goal", teamId: "unknown", playerId: "p3" },
      ]),
      fixture(2, "c", "a", [1, 0], [
        { minute: 10, type: "goal", teamId: "home", playerId: "p1" },
      ]),
      fixture(3, "b", "c", null),
    ];

    expect(topScorers(fixtures, 2)).toEqual([
      { playerId: "p1", clubId: "b", goals: 2 },
      { playerId: "p1", clubId: "c", goals: 1 },
    ]);
    expect(topScorers(fixtures, 3)[2]).toEqual({ playerId: "p2", clubId: "a", goals: 1 });
    expect(topScorers(fixtures, -1)).toEqual([]);
  });
});

describe("teamStats", () => {
  it("uses both sides of the score and finds the longest streak in round order", () => {
    const fixtures = Object.freeze([
      fixture(7, "a", "b", [3, 0]),
      fixture(3, "a", "b", [0, 0]),
      fixture(1, "b", "a", [1, 3]),
      fixture(4, "a", "b", [1, 0]),
      fixture(6, "b", "a", [1, 0]),
      fixture(2, "a", "b", [2, 0]),
      fixture(5, "a", "b", [2, 1]),
      fixture(8, "a", "c", null),
      fixture(1, "a", "b", [1, 0], [], 2),
      fixture(2, "b", "a", [0, 1], [], 2),
    ]);

    expect(teamStats(fixtures)).toEqual([
      { clubId: "a", goalsFor: 13, goalsAgainst: 3, cleanSheets: 6, winStreak: 2 },
      { clubId: "b", goalsFor: 3, goalsAgainst: 13, cleanSheets: 2, winStreak: 1 },
    ]);
  });
});

describe("cardTable", () => {
  it("counts both card colors by player and ranks red before yellow", () => {
    const fixtures = [
      fixture(1, "a", "b", [0, 0], [
        { minute: 10, type: "yellow", teamId: "home", playerId: "p1" },
        { minute: 20, type: "yellow", teamId: "home", playerId: "p1" },
        { minute: 30, type: "red", teamId: "away", playerId: "p2" },
        { minute: 40, type: "yellow", teamId: "away", playerId: "p2" },
        { minute: 50, type: "red", teamId: "home" },
        { minute: 60, type: "injury", teamId: "home", playerId: "p3" },
      ]),
      fixture(2, "b", "a", [0, 0], [
        { minute: 15, type: "red", teamId: "away", playerId: "p4" },
      ]),
    ];
    expect(cardTable(fixtures)).toEqual([
      { playerId: "p2", clubId: "b", yellowCards: 1, redCards: 1 },
      { playerId: "p4", clubId: "a", yellowCards: 0, redCards: 1 },
      { playerId: "p1", clubId: "a", yellowCards: 2, redCards: 0 },
    ]);
  });
});

it("returns empty tables when no fixture has a result", () => {
  const fixtures = [fixture(1, "a", "b", null)];
  expect(topScorers(fixtures, 10)).toEqual([]);
  expect(teamStats(fixtures)).toEqual([]);
  expect(cardTable(fixtures)).toEqual([]);
});
