import type { Fixture } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { calculateStandings } from "./index";

function match(home: string, away: string, score?: [number, number]): Fixture {
  return {
    id: `${home}-${away}`, leagueId: "league", season: 1, round: 1,
    kickoffAt: "2026-12-01T18:00:00.000Z", homeClubId: home, awayClubId: away, seed: 1,
    result: score ? {
      homeTeamId: home, awayTeamId: away, homeGoals: score[0], awayGoals: score[1], events: [],
    } : null,
  };
}

describe("calculateStandings", () => {
  it("counts results and keeps clubs with only unplayed matches", () => {
    const rows = calculateStandings(["a", "b", "c", "d"], [
      match("a", "b", [1, 0]), match("b", "c", [4, 4]), match("a", "d"),
    ]);
    expect(rows).toEqual([
      { clubId: "a", played: 1, won: 1, drawn: 0, lost: 0, goalsFor: 1, goalsAgainst: 0, points: 3 },
      { clubId: "c", played: 1, won: 0, drawn: 1, lost: 0, goalsFor: 4, goalsAgainst: 4, points: 1 },
      { clubId: "b", played: 2, won: 0, drawn: 1, lost: 1, goalsFor: 4, goalsAgainst: 5, points: 1 },
      { clubId: "d", played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 },
    ]);
  });

  it("uses goals scored when points and goal difference are tied", () => {
    const rows = calculateStandings(["a", "b", "c"], [
      match("a", "c", [1, 0]), match("b", "c", [3, 2]),
    ]);
    expect(rows.map(({ clubId }) => clubId)).toEqual(["b", "a", "c"]);
  });

  it("uses points from matches within a tied group before alphabetical order", () => {
    const rows = calculateStandings(["a", "b", "c", "d", "e"], [
      match("b", "a", [1, 0]), match("d", "b", [1, 0]), match("a", "d", [1, 0]),
    ]);
    expect(rows.map(({ clubId }) => clubId)).toEqual(["a", "b", "d", "c", "e"]);

    const twoTied = calculateStandings(["a", "b", "c", "d"], [
      match("b", "a", [1, 0]), match("a", "c", [1, 0]), match("d", "b", [1, 0]),
    ]);
    expect(twoTied.map(({ clubId }) => clubId)).toEqual(["d", "b", "a", "c"]);
  });

  it("adds head-to-head points across a three-club tie", () => {
    const rows = calculateStandings(["a", "b", "c", "x"], [
      match("c", "a", [1, 0]), match("b", "c", [0, 0]), match("a", "b", [0, 0]),
      match("a", "x", [1, 0]), match("c", "x", [0, 1]), match("b", "x", [1, 1]),
      match("x", "b", [0, 0]),
    ]);
    expect(rows.map(({ clubId }) => clubId)).toEqual(["x", "c", "b", "a"]);
  });
});
