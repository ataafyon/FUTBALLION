import { describe, expect, it } from "vitest";
import { buildRemoteStandings, type RemoteClub, type RemoteFixture } from "./remote-table";

const crest: RemoteClub["crest"] = { type: "uploaded", url: "data:image/png;base64,AA==" };
const clubs: RemoteClub[] = [
  { id: "a", name: "Yelkenkaya", short_name: "YLK", crest },
  { id: "b", name: "Kozdere", short_name: "KZD", crest },
  { id: "c", name: "Çamtepe", short_name: "ÇMT", crest },
];

const fixture: RemoteFixture = {
  id: "maç",
  league_id: "lig",
  season: 2,
  round: 1,
  kickoff_at: "2026-12-01T18:00:00Z",
  home_club_id: "a",
  away_club_id: "b",
  seed: 7,
  result: { homeTeamId: "a", awayTeamId: "b", homeGoals: 2, awayGoals: 0, events: [] },
};

describe("buildRemoteStandings", () => {
  it("güncel sezonun oynanmış lig maçlarından tabloyu çıkarır ve menajerin kulübünü belirler", () => {
    const view = buildRemoteStandings(clubs, [
      { ...fixture, id: "geçmiş", season: 1, round: 30 },
      { ...fixture, id: "gelecek", round: 3, result: null },
      { ...fixture, id: "başka-lig", round: 4, away_club_id: "d" },
      fixture,
    ], "b", 3, 2);

    expect(view).toMatchObject({ tier: 3, season: 2, roundLabel: "1. hafta" });
    expect(view.clubs.filter(({ isUser }) => isUser)).toEqual([
      { id: "b", name: "Kozdere", shortName: "KZD", crest, isUser: true },
    ]);
    expect(view.table).toMatchObject([
      { clubId: "a", played: 1, points: 3, goalDifference: 2, form: ["G"], zone: "promotion" },
      { clubId: "c", played: 0, points: 0, form: [] },
      { clubId: "b", played: 1, points: 0, goalDifference: -2, form: ["M"], zone: "promotion" },
    ]);
  });

  it("sezon başlamadan tüm kulüpleri sıfır puanla listeler", () => {
    const view = buildRemoteStandings(clubs, [], "a", 3, 2);

    expect(view.roundLabel).toBe("Henüz maç oynanmadı");
    expect(view.table).toHaveLength(clubs.length);
    expect(view.table.every(({ played, points }) => played === 0 && points === 0)).toBe(true);
  });
});
