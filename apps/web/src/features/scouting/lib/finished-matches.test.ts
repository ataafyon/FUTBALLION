import type { Fixture } from "@futballion/shared";
import { describe, expect, it } from "vitest";
import { finishedMatches, formationIn } from "./report";

function match(id: string, kickoffAt: string, home: string, away: string, played = true): Fixture {
  return {
    id, leagueId: "l", season: 1, round: 1, kickoffAt, homeClubId: home, awayClubId: away, seed: 0,
    result: played
      ? { homeTeamId: home, awayTeamId: away, homeGoals: 1, awayGoals: 0, events: [],
          lineups: { home: { formation: "4-4-2", playerIds: [] }, away: { formation: "4-3-3", playerIds: [] } } }
      : null,
  };
}

describe("rakibin bitmiş maçları", () => {
  it("yalnızca kulübün oynadığı ve sonucu olan maçları eskiden yeniye sıralar", () => {
    const fixtures = [
      match("c", "2026-12-05T18:00:00Z", "rakip", "a"),
      match("a", "2026-12-01T18:00:00Z", "b", "rakip"),
      match("x", "2026-12-02T18:00:00Z", "a", "b"),
      match("y", "2026-12-07T18:00:00Z", "rakip", "b", false),
      match("b", "2026-12-03T18:00:00Z", "rakip", "c"),
    ];
    expect(finishedMatches(fixtures, "rakip").map(({ id }) => id)).toEqual(["a", "b", "c"]);
  });

  it("kulübün ev sahibi veya deplasman olduğu maçtaki dizilişini bulur", () => {
    const [home] = finishedMatches([match("a", "2026-12-01T18:00:00Z", "rakip", "b")], "rakip");
    const [away] = finishedMatches([match("b", "2026-12-01T18:00:00Z", "a", "rakip")], "rakip");
    expect(formationIn(home, "rakip")).toBe("4-4-2");
    expect(formationIn(away, "rakip")).toBe("4-3-3");
  });

  it("sonuçta diziliş yoksa null verir", () => {
    const [fixture] = finishedMatches([match("a", "2026-12-01T18:00:00Z", "rakip", "b")], "rakip");
    expect(formationIn({ ...fixture, result: { ...fixture.result, lineups: undefined } }, "rakip")).toBeNull();
  });
});
