import { describe, expect, it } from "vitest";
import { formatReport, runBalanceReport } from "./index";

describe("denge raporu", () => {
  it("aynı tohumla aynı raporu üretir ve sezonları doğru toplar", () => {
    const options = { seasons: 2, seed: 80 };
    const report = runBalanceReport(options);
    expect(runBalanceReport(options)).toEqual(report);
    expect(report.matches).toBe(480);

    const { homeWinRate, awayWinRate, drawRate, winRateDifference } = report.homeAdvantage;
    expect(homeWinRate + awayWinRate + drawRate).toBeCloseTo(1);
    expect(winRateDifference).toBeCloseTo(homeWinRate - awayWinRate);

    const tactics = Object.values(report.tactics);
    expect(tactics.reduce((sum, tactic) => sum + tactic.played, 0)).toBe(960);
    expect(tactics.reduce((sum, tactic) => sum + tactic.wins, 0)).toBeCloseTo(480 * (1 - drawRate));
    for (const tactic of tactics) {
      expect(tactic.played).toBeGreaterThan(0);
      expect(tactic.winRate).toBeCloseTo(tactic.wins / tactic.played);
    }

    const points = Object.entries(report.points.histogram);
    expect(points.reduce((sum, [, count]) => sum + count, 0)).toBe(32);
    expect(points.reduce((sum, [value, count]) => sum + Number(value) * count, 0))
      .toBeCloseTo(480 * (3 - drawRate));
    expect(report.points.min).toBe(Number(points[0]![0]));
    expect(report.points.max).toBe(Number(points.at(-1)![0]));

    for (const value of Object.values(report.perMatch)) expect(value).toBeGreaterThan(0);
    const { young, adult, veteran } = report.development;
    expect(young.players + adult.players + veteran.players).toBe(800);
    expect(young.meanChange).toBeGreaterThan(adult.meanChange);
    expect(adult.meanChange).toBeGreaterThan(0);
    expect(veteran.meanChange).toBeLessThan(0);

    const formatted = formatReport(report);
    expect(formatted).toContain("2 sezon · 480 maç");
    expect(formatted).toContain("Ev sahibi avantajı");
    expect(formatted).toContain("Oyun tarzı (4-4-2)");
    expect(formatted).toContain("Ortalama ağırlıklı özellik değişimi");
  }, 10_000);

  it.each([0, -1, 1.5, Infinity])("geçersiz sezon sayısını reddeder (%s)", (seasons) => {
    expect(() => runBalanceReport({ seasons, seed: 80 })).toThrow(RangeError);
  });

  it("geçersiz tohumu reddeder", () => {
    expect(() => runBalanceReport({ seasons: 1, seed: NaN })).toThrow(RangeError);
  });
});
