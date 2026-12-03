import { describe, expect, it } from "vitest";
import type { Fixture } from "@futballion/shared";
import { buildTable, formatGoalDifference, recentForm, zoneFor, type TableClub } from "./table";

let id = 0;
function match(round: number, home: string, away: string, homeGoals?: number, awayGoals?: number): Fixture {
  id++;
  return {
    id: `f${id}`,
    leagueId: "l",
    season: 1,
    round,
    kickoffAt: "2026-12-01T18:00:00Z",
    homeClubId: home,
    awayClubId: away,
    seed: id,
    result:
      homeGoals === undefined || awayGoals === undefined
        ? null
        : { homeTeamId: home, awayTeamId: away, homeGoals, awayGoals, events: [] },
  };
}

describe("zoneFor", () => {
  it("1. Lig: ilk sıra şampiyon, son 3 düşer, çıkış yok", () => {
    expect(zoneFor(1, 16, 1)).toBe("champion");
    expect(zoneFor(2, 16, 1)).toBe("none");
    expect(zoneFor(13, 16, 1)).toBe("none");
    expect(zoneFor(14, 16, 1)).toBe("relegation");
    expect(zoneFor(16, 16, 1)).toBe("relegation");
  });

  it("2. Lig: ilk 3 çıkar, son 3 düşer", () => {
    expect(zoneFor(1, 16, 2)).toBe("promotion");
    expect(zoneFor(3, 16, 2)).toBe("promotion");
    expect(zoneFor(4, 16, 2)).toBe("none");
    expect(zoneFor(14, 16, 2)).toBe("relegation");
  });

  it("3. Lig: ilk 3 çıkar, düşüş yok", () => {
    expect(zoneFor(3, 16, 3)).toBe("promotion");
    expect(zoneFor(16, 16, 3)).toBe("none");
  });

  it("tek lig varken düşme yok; en alt lig kaçıncı kademe olursa olsun düşmez", () => {
    expect(zoneFor(1, 16, 1, 1)).toBe("champion");
    expect(zoneFor(16, 16, 1, 1)).toBe("none");
    expect(zoneFor(16, 16, 2, 2)).toBe("none");
    expect(zoneFor(14, 16, 3, 5)).toBe("relegation");
    expect(zoneFor(2, 16, 5, 5)).toBe("promotion");
  });
});

describe("recentForm", () => {
  const fixtures = [
    match(3, "a", "b", 0, 0), // B
    match(1, "a", "b", 2, 0), // G
    match(2, "c", "a", 1, 0), // M (a deplasmanda kaybetti)
    match(4, "b", "a", 1, 3), // G (a deplasmanda kazandı)
    match(5, "a", "c", 1, 2), // M
    match(6, "c", "a", 2, 2), // B
    match(7, "a", "b"), // oynanmadı
  ];

  it("son 5 maçı eskiden yeniye verir, oynanmayanı atlar", () => {
    expect(recentForm("a", fixtures)).toEqual(["M", "B", "G", "M", "B"]);
  });

  it("5'ten az maç varsa hepsini verir", () => {
    expect(recentForm("b", fixtures)).toEqual(["M", "B", "M"]);
  });

  it("hiç maç yoksa boş", () => {
    expect(recentForm("d", fixtures)).toEqual([]);
  });
});

describe("buildTable", () => {
  const clubs: TableClub[] = ["a", "b", "c", "d"].map((c) => ({ id: c, name: c, shortName: c }));

  it("sıralar, averajı ve bölgeyi hesaplar", () => {
    const table = buildTable(
      clubs,
      [match(1, "a", "b", 3, 0), match(1, "c", "d", 1, 1), match(2, "b", "c", 0, 2), match(2, "d", "a", 0, 1)],
      2,
    );
    expect(table.map((r) => r.clubId)).toEqual(["a", "c", "d", "b"]);
    expect(table[0]).toMatchObject({ position: 1, played: 2, won: 2, points: 6, goalDifference: 4, zone: "promotion" });
    expect(table[3]).toMatchObject({ position: 4, lost: 2, goalDifference: -5, form: ["M", "M"], zone: "relegation" });
  });

  it("hiç maç oynanmadıysa herkes 0 puanla listelenir", () => {
    const table = buildTable(clubs, [], 3);
    expect(table).toHaveLength(4);
    expect(table.every((r) => r.points === 0 && r.form.length === 0)).toBe(true);
  });
});

describe("formatGoalDifference", () => {
  it("artı, sıfır ve eksiyi doğru yazar", () => {
    expect(formatGoalDifference(3)).toBe("+3");
    expect(formatGoalDifference(0)).toBe("0");
    expect(formatGoalDifference(-2)).toBe("-2");
  });
});
