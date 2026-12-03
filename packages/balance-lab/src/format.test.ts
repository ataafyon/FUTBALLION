import { describe, expect, it } from "vitest";
import type { BalanceReport } from "./index";
import { formatReport } from "./format";

const tactic = { played: 10, wins: 4, winRate: 0.4 };
const report: BalanceReport = {
  seasons: 1, seed: 80, matches: 240,
  perMatch: { goals: 2.5, yellowCards: 3, redCards: 0.1, injuries: 0.2 },
  points: { min: 20, max: 60, mean: 40, histogram: { 20: 1, 60: 1 } },
  tactics: { attacking: tactic, balanced: tactic, defensive: tactic },
  homeAdvantage: {
    homeWinRate: 0.4, awayWinRate: 0.4, drawRate: 0.2,
    winRateDifference: -0.00001, goalsPerMatchDifference: -0.001,
  },
  development: {
    young: { players: 10, meanChange: 1.5 },
    adult: { players: 10, meanChange: -0.0001 },
    veteran: { players: 10, meanChange: -1.5 },
  },
};

describe("formatReport", () => {
  it("sıfıra yuvarlanan negatifleri eksisiz, gerçek negatifleri eksiyle yazar", () => {
    const text = formatReport(report);
    expect(text).not.toContain("-0,00");
    expect(text).toContain("| Maç başına gol farkı | 0,00 |");
    expect(text).toContain("| Galibiyet farkı (yüzde puan) | 0,00 |");
    expect(text).toContain("| 22–29 | 10 | 0,00 |");
    expect(text).toContain("| 30–34 | 10 | -1,50 |");
  });
});
