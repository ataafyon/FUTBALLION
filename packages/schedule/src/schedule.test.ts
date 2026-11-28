import { describe, expect, it } from "vitest";
import type { Fixture } from "@futballion/shared";
import { formatCountdown, formatKickoffTr, isLineupLocked, nextKickoff } from "./schedule";

// Tüm tarihler UTC yazılır. İstanbul = UTC+3, yani 21:00 İstanbul = 18:00 UTC.
const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function fixture(id: string, kickoffAt: string, played = false): Fixture {
  return {
    id,
    leagueId: "lig-3",
    season: 1,
    round: 1,
    kickoffAt,
    homeClubId: "ev",
    awayClubId: "dep",
    seed: 1,
    result: played
      ? { homeTeamId: "ev", awayTeamId: "dep", homeGoals: 1, awayGoals: 0, events: [] }
      : null,
  };
}

describe("nextKickoff", () => {
  const fixtures = [
    fixture("h3", "2026-12-05T18:00:00Z"),
    fixture("h1", "2026-12-01T18:00:00Z", true),
    fixture("h2", "2026-12-03T18:00:00Z"),
  ];

  it("oynanmamış en yakın maçı bulur (sıra karışık olsa da)", () => {
    expect(nextKickoff(fixtures, new Date("2026-11-30T10:00:00Z"))?.id).toBe("h2");
  });

  it("oynanmış maçı atlar", () => {
    expect(nextKickoff(fixtures, new Date("2026-11-01T00:00:00Z"))?.id).toBe("h2");
  });

  it("başlama saati geçen maçı atlar, tam başlama anındaki maçı sayar", () => {
    expect(nextKickoff(fixtures, new Date("2026-12-03T18:00:00Z"))?.id).toBe("h2");
    expect(nextKickoff(fixtures, new Date("2026-12-03T18:00:01Z"))?.id).toBe("h3");
  });

  it("ay ve yıl sonunu geçen fikstürde doğru maçı bulur", () => {
    const yearEnd = [fixture("ocak", "2027-01-01T18:00:00Z"), fixture("aralik", "2026-12-30T18:00:00Z")];
    expect(nextKickoff(yearEnd, new Date("2026-12-31T12:00:00Z"))?.id).toBe("ocak");
  });

  it("maç kalmadıysa null döner", () => {
    expect(nextKickoff(fixtures, new Date("2026-12-06T00:00:00Z"))).toBeNull();
    expect(nextKickoff([], new Date("2026-12-06T00:00:00Z"))).toBeNull();
  });
});

describe("isLineupLocked", () => {
  const kickoff = "2026-12-01T18:00:00Z";
  const at = (msBefore: number) => new Date(Date.parse(kickoff) - msBefore);

  it("tam 5 dakika kala kilitlenir", () => {
    expect(isLineupLocked(kickoff, at(5 * MIN))).toBe(true);
  });

  it("4:59 kala kilitli", () => {
    expect(isLineupLocked(kickoff, at(4 * MIN + 59 * 1000))).toBe(true);
  });

  it("5:01 kala açık", () => {
    expect(isLineupLocked(kickoff, at(5 * MIN + 1000))).toBe(false);
  });

  it("maç başladıktan sonra kilitli kalır", () => {
    expect(isLineupLocked(kickoff, new Date("2026-12-01T19:00:00Z"))).toBe(true);
  });

  it("Date nesnesiyle de çalışır", () => {
    expect(isLineupLocked(new Date(kickoff), at(DAY))).toBe(false);
  });

  it("gece yarısına yakın maçta gün değişimini doğru hesaplar", () => {
    // 2 Aralık 00:02 İstanbul (1 Aralık 21:02 UTC) maçı: 1 Aralık 23:56'da açık, 23:57'den itibaren kilitli.
    const lateKickoff = "2026-12-01T21:02:00Z";
    expect(isLineupLocked(lateKickoff, new Date("2026-12-01T20:56:00Z"))).toBe(false);
    expect(isLineupLocked(lateKickoff, new Date("2026-12-01T20:57:00Z"))).toBe(true);
  });

  it("geçersiz tarihte hata verir", () => {
    expect(() => isLineupLocked("tarih-değil", new Date())).toThrow();
  });
});

describe("formatCountdown", () => {
  it("gün, saat ve dakika yazar", () => {
    expect(formatCountdown(DAY + 3 * HOUR + 12 * MIN)).toBe("1 gün 3 sa 12 dk");
  });

  it("saniyeleri aşağı yuvarlar", () => {
    expect(formatCountdown(DAY + 3 * HOUR + 12 * MIN + 59 * 1000)).toBe("1 gün 3 sa 12 dk");
  });

  it("gün yoksa yazmaz", () => {
    expect(formatCountdown(3 * HOUR + 5 * MIN)).toBe("3 sa 5 dk");
  });

  it("sadece dakika kaldıysa sadece dakikayı yazar", () => {
    expect(formatCountdown(45 * MIN)).toBe("45 dk");
  });

  it("gün varsa sıfır saati de yazar", () => {
    expect(formatCountdown(2 * DAY + 7 * MIN)).toBe("2 gün 0 sa 7 dk");
  });

  it("1 dakikadan az kaldıysa özel metin yazar", () => {
    expect(formatCountdown(30 * 1000)).toBe("1 dk'dan az");
  });

  it("süre bittiyse 0 dk yazar", () => {
    expect(formatCountdown(0)).toBe("0 dk");
    expect(formatCountdown(-5 * MIN)).toBe("0 dk");
    expect(formatCountdown(Number.NaN)).toBe("0 dk");
  });
});

describe("formatKickoffTr", () => {
  it("21:00 İstanbul maçını yazar", () => {
    expect(formatKickoffTr("2026-12-01T18:00:00Z")).toBe("1 Ara Sal, 21:00");
  });

  it("gün değişimi: UTC 22:00 İstanbul'da ertesi gün 01:00'dir", () => {
    expect(formatKickoffTr("2026-12-01T22:00:00Z")).toBe("2 Ara Çar, 01:00");
  });

  it("ay sonu: 30 Kasım UTC gecesi İstanbul'da 1 Aralık olur", () => {
    expect(formatKickoffTr("2026-11-30T21:30:00Z")).toBe("1 Ara Sal, 00:30");
  });

  it("yıl sonu: 31 Aralık UTC gecesi İstanbul'da 1 Ocak olur", () => {
    expect(formatKickoffTr("2026-12-31T21:00:00Z")).toBe("1 Oca Cum, 00:00");
  });

  it("Türkçe karakterli ay ve günleri yazar", () => {
    expect(formatKickoffTr("2027-02-04T18:00:00Z")).toBe("4 Şub Per, 21:00");
    expect(formatKickoffTr("2026-08-15T18:05:00Z")).toBe("15 Ağu Cmt, 21:05");
  });
});
