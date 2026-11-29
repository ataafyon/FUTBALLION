import { describe, expect, it } from "vitest";
import { generateFixtures } from "@futballion/league";
import type { Fixture } from "@futballion/shared";
import { clubFixtures, defaultRound, fixturesForRound, formatKickoffTr, outcomeFor } from "./fixtures";

const clubIds = Array.from({ length: 16 }, (_, i) => `c${i + 1}`);
const fixtures = generateFixtures({ clubIds, leagueId: "l", season: 1, startDate: "2026-12-01", seed: 7 });

function withResult(f: Fixture, homeGoals: number, awayGoals: number): Fixture {
  return { ...f, result: { homeTeamId: f.homeClubId, awayTeamId: f.awayClubId, homeGoals, awayGoals, events: [] } };
}

describe("defaultRound", () => {
  it("sıradaki haftayı verir, sezon bittiyse 30", () => {
    expect(defaultRound(1)).toBe(1);
    expect(defaultRound(12)).toBe(12);
    expect(defaultRound(31)).toBe(30);
    expect(defaultRound(0)).toBe(1);
  });
});

describe("fixturesForRound", () => {
  it("haftanın 8 maçını verir, kullanıcının maçı en üstte", () => {
    const round = fixturesForRound(fixtures, 5, "c9");
    expect(round).toHaveLength(8);
    expect(round.every((f) => f.round === 5)).toBe(true);
    expect([round[0]!.homeClubId, round[0]!.awayClubId]).toContain("c9");
  });

  it("kullanıcı verilmezse fikstür sırası korunur", () => {
    expect(fixturesForRound(fixtures, 5)).toEqual(fixtures.filter((f) => f.round === 5));
  });
});

describe("clubFixtures", () => {
  it("kulübün 30 maçını hafta sırasıyla verir", () => {
    const mine = clubFixtures(fixtures, "c3");
    expect(mine).toHaveLength(30);
    expect(mine.map((f) => f.round)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
  });
});

describe("outcomeFor", () => {
  const f = fixtures[0]!;
  it("ev sahibi ve deplasman açısından doğru sonucu verir", () => {
    const played = withResult(f, 2, 1);
    expect(outcomeFor(played, f.homeClubId)).toBe("G");
    expect(outcomeFor(played, f.awayClubId)).toBe("M");
    expect(outcomeFor(withResult(f, 1, 1), f.awayClubId)).toBe("B");
  });

  it("oynanmamış maçta null", () => {
    expect(outcomeFor(f, f.homeClubId)).toBeNull();
  });
});

describe("formatKickoffTr", () => {
  it("fikstürde her maçın kendi başlama saatini İstanbul saatiyle yazar", () => {
    expect(formatKickoffTr(fixtures[0]!.kickoffAt)).toBe("1 Ara Sal, 10:00");
    expect(formatKickoffTr(fixtures[1]!.kickoffAt)).toBe("1 Ara Sal, 15:00");
  });

  it("gün, ay ve yıl değişimini doğru yazar", () => {
    expect(formatKickoffTr("2026-12-01T22:00:00Z")).toBe("2 Ara Çar, 01:00");
    expect(formatKickoffTr("2026-12-31T21:00:00Z")).toBe("1 Oca Cum, 00:00");
    expect(formatKickoffTr("2027-02-04T18:00:00Z")).toBe("4 Şub Per, 21:00");
  });
});
