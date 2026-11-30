import { describe, expect, it } from "vitest";
import type { Fixture, Formation, MatchEvent } from "@futballion/shared";
import { buildScoutingReport, formationFrequency, nextOpponentId, topScorersOf, type ScoutingClub } from "./report";

const crest = { type: "uploaded" as const, url: "data:image/png;base64,AA==" };
const club = (id: string): ScoutingClub => ({ id, name: `${id} Spor`, shortName: id.toUpperCase(), crest });
const CLUBS = ["rakip", "biz", "a", "b", "c", "d", "e"].map(club);

let n = 0;
function match(
  round: number,
  home: string,
  away: string,
  score?: [number, number],
  formations?: { home?: Formation; away?: Formation },
  events: MatchEvent[] = [],
): Fixture {
  n++;
  const day = String(round).padStart(2, "0");
  return {
    id: `f${n}`,
    leagueId: "l",
    season: 1,
    round,
    kickoffAt: `2026-12-${day}T18:00:00Z`,
    homeClubId: home,
    awayClubId: away,
    seed: 0,
    result: score
      ? {
          homeTeamId: home,
          awayTeamId: away,
          homeGoals: score[0],
          awayGoals: score[1],
          events,
          playerNames: { p1: "Kaan Yel", p2: "Deniz Kaya", p3: "Arda Su", p4: "Ege Tan" },
          lineups: {
            ...(formations?.home ? { home: { formation: formations.home, playerIds: [] } } : {}),
            ...(formations?.away ? { away: { formation: formations.away, playerIds: [] } } : {}),
          },
        }
      : null,
  };
}

const goal = (minute: number, teamId: string, playerId: string): MatchEvent => ({ minute, type: "goal", teamId, playerId });

// Rakibin 7 bitmiş maçı (karışık sırada), 1 bitmemiş maçı ve kullanıcıyla sıradaki maçı.
const fixtures: Fixture[] = [
  match(6, "rakip", "e", [2, 0], { home: "4-3-3" }, [goal(10, "rakip", "p1"), goal(50, "rakip", "p1")]),
  match(1, "a", "rakip", [1, 1], { away: "4-4-2" }, [goal(5, "rakip", "p2")]),
  match(3, "rakip", "c", [0, 2], { home: "4-3-3" }),
  match(2, "rakip", "b", [3, 1], { home: "4-4-2" }, [goal(1, "rakip", "p1"), goal(2, "rakip", "p3"), goal(3, "b", "p9")]),
  match(5, "d", "rakip", [0, 1], { away: "5-3-2" }, [goal(70, "rakip", "p4")]),
  match(4, "e", "rakip", [2, 2], { away: "4-3-3" }, [goal(8, "rakip", "p2"), goal(9, "rakip", "p2")]),
  match(7, "rakip", "a", [1, 0], {}, [goal(30, "rakip", "p3")]),
  match(8, "b", "rakip"), // oynanmadı / yayını bitmedi
  match(8, "biz", "c"),
  match(9, "rakip", "biz"), // kullanıcının sıradaki maçı değil (8. hafta önce)
];

describe("formationFrequency", () => {
  it("yalnızca bitmiş maçları sayar", () => {
    const withUnfinished = [...fixtures, { ...match(10, "rakip", "a"), result: null }];
    expect(formationFrequency(withUnfinished, "rakip")).toEqual([
      { formation: "4-3-3", count: 3 },
      { formation: "4-4-2", count: 2 },
      { formation: "5-3-2", count: 1 },
    ]);
  });

  it("dizilişi bilinmeyen maç sayılmaz; eşitlikte en son oynanan önce", () => {
    const two = [match(1, "rakip", "a", [0, 0], { home: "3-5-2" }), match(2, "rakip", "b", [0, 0], { home: "4-2-3-1" })];
    expect(formationFrequency(two, "rakip").map((f) => f.formation)).toEqual(["4-2-3-1", "3-5-2"]);
    expect(formationFrequency([match(1, "rakip", "a", [1, 0])], "rakip")).toEqual([]);
  });
});

describe("nextOpponentId", () => {
  it("kullanıcının en erken bitmemiş maçındaki rakip", () => {
    expect(nextOpponentId(fixtures, "biz")).toBe("c");
    expect(nextOpponentId(fixtures, "yok")).toBeNull();
  });
});

describe("buildScoutingReport", () => {
  const report = buildScoutingReport({
    opponentId: "rakip",
    fixtures,
    clubs: CLUBS,
    suspended: [
      { id: "s2", name: "Zeki Ak", matches: 1 },
      { id: "s1", name: "Ali Er", matches: 2 },
      { id: "s3", name: "Bora Can", matches: 0 },
    ],
  })!;

  it("son 5 bitmiş maç, tarih sırasıyla (eskiden yeniye)", () => {
    expect(report.recent.map((m) => m.round)).toEqual([3, 4, 5, 6, 7]);
  });

  it("sonuç, skor, rakip ve iç/dış saha doğru", () => {
    const r5 = report.recent.find((m) => m.round === 5)!;
    expect(r5).toMatchObject({ home: false, goalsFor: 1, goalsAgainst: 0, outcome: "G", formation: "5-3-2" });
    expect(r5.against?.id).toBe("d");
    expect(report.recent.find((m) => m.round === 3)).toMatchObject({ home: true, outcome: "M" });
    expect(report.recent.find((m) => m.round === 4)).toMatchObject({ outcome: "B" });
    expect(report.recent.find((m) => m.round === 7)!.formation).toBeNull();
  });

  it("diziliş sıklığı sadece son 5 maçtan", () => {
    expect(report.formations).toEqual([
      { formation: "4-3-3", count: 3 },
      { formation: "5-3-2", count: 1 },
    ]);
  });

  it("sezonun en golcü 3 oyuncusu; rakibin golleri sayılmaz; eşitlikte ada göre", () => {
    expect(report.topScorers).toEqual([
      { playerId: "p2", name: "Deniz Kaya", goals: 3 },
      { playerId: "p1", name: "Kaan Yel", goals: 3 },
      { playerId: "p3", name: "Arda Su", goals: 2 },
    ]);
  });

  it("cezalılar: sadece cezası olanlar, ada göre", () => {
    expect(report.suspended.map((p) => p.name)).toEqual(["Ali Er", "Zeki Ak"]);
  });

  it("bilinmeyen rakipte null", () => {
    expect(buildScoutingReport({ opponentId: "yok", fixtures, clubs: CLUBS })).toBeNull();
  });

  it("hiç bitmiş maç yoksa boş rapor", () => {
    const empty = buildScoutingReport({ opponentId: "rakip", fixtures: [match(1, "rakip", "a")], clubs: CLUBS })!;
    expect(empty).toMatchObject({ recent: [], formations: [], topScorers: [], suspended: [] });
  });
});

describe("topScorersOf", () => {
  it("maç sonucunda ad yoksa yedek ad listesini kullanır", () => {
    const f = match(1, "rakip", "a", [1, 0], {}, [goal(5, "rakip", "x9")]);
    expect(topScorersOf([f], "rakip", (id) => (id === "x9" ? "Yedek Ad" : undefined))).toEqual([
      { playerId: "x9", name: "Yedek Ad", goals: 1 },
    ]);
  });
});
