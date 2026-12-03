import { describe, expect, it } from "vitest";
import { createMatchState, matchWinner, penaltyShootout, simulateExtraTime, simulateKnockoutMatch, simulateMatchWithTactics } from "./simulate";
import type { MatchSide } from "./tactics";
import type { Position } from "@futballion/shared";

const positions: Position[] = ["GK", "DF", "DF", "DF", "DF", "MF", "MF", "MF", "MF", "FW", "FW"];
function side(id: string, rating: number): MatchSide {
  return {
    team: {
      id, name: id,
      lineup: positions.map((position, index) => ({ id: `${id}-${index}`, name: `${id} ${index}`, position, rating, age: 25 })),
      substitutes: positions.slice(0, 7).map((position, index) => ({ id: `${id}-s${index}`, name: `${id} s${index}`, position, rating, age: 25 })),
    },
  };
}
const a = side("A", 60);
const b = side("B", 60);

describe("eleme maçı", () => {
  it("her maçın bir kazananı olur; uzatma ve penaltılar yalnızca gerektiğinde oynanır", () => {
    let extraTime = 0;
    let shootouts = 0;
    for (let seed = 0; seed < 400; seed++) {
      const result = simulateKnockoutMatch(a, b, seed);
      expect(matchWinner(result)).not.toBeNull();
      const regular = result.events.filter(({ minute }) => minute <= 90);
      const regularHome = regular.filter(({ type, teamId }) => type === "goal" && teamId === "A").length;
      const regularAway = regular.filter(({ type, teamId }) => type === "goal" && teamId === "B").length;
      if (result.extraTime) {
        extraTime++;
        expect(regularHome).toBe(regularAway);
        expect(Math.max(...result.events.map(({ minute }) => minute))).toBeLessThanOrEqual(120);
      } else {
        expect(regularHome).not.toBe(regularAway);
        expect(result.events.every(({ minute }) => minute <= 90)).toBe(true);
      }
      if (result.shootout) {
        shootouts++;
        expect(result.extraTime).toBe(true);
        expect(result.homeGoals).toBe(result.awayGoals);
        expect(result.shootout.home).not.toBe(result.shootout.away);
        const scored = (team: string) => result.shootout!.kicks.filter((kick) => kick.teamId === team && kick.scored).length;
        expect([scored("A"), scored("B")]).toEqual([result.shootout.home, result.shootout.away]);
      } else if (result.extraTime) {
        expect(result.homeGoals).not.toBe(result.awayGoals);
      }
    }
    expect(extraTime).toBeGreaterThan(0);
    expect(shootouts).toBeGreaterThan(0);
  });

  it("uzatmada oynayan oyuncunun süresi 120 dakikaya kadar sayılır", () => {
    const seed = Array.from({ length: 400 }, (_, index) => index).find((value) => simulateKnockoutMatch(a, b, value).extraTime)!;
    const result = simulateKnockoutMatch(a, b, seed);
    expect(Math.max(...Object.values(result.playerMinutes!))).toBe(120);
  });

  it("aynı tohumla aynı sonucu verir", () => {
    for (let seed = 0; seed < 50; seed++) expect(simulateKnockoutMatch(a, b, seed)).toEqual(simulateKnockoutMatch(a, b, seed));
  });

  it("tarafsız sahada ev sahibi avantajı yoktur: takımların yeri değişince sonuç dağılımı simetriktir", () => {
    let homeWins = 0;
    let awayWins = 0;
    for (let seed = 0; seed < 3000; seed++) {
      const winner = matchWinner(simulateKnockoutMatch(a, b, seed));
      if (winner === "A") homeWins++; else awayWins++;
    }
    expect(Math.abs(homeWins - awayWins) / 3000).toBeLessThan(0.05);
  });

  it("lig maçı değişmez ve uzatma/penaltı alanı taşımaz", () => {
    const league = simulateMatchWithTactics(a, b, 11);
    expect(league.extraTime).toBeUndefined();
    expect(league.shootout).toBeUndefined();
  });

  it("uzatma ve penaltılar sıra dışında oynanamaz", () => {
    expect(() => simulateExtraTime(createMatchState(a, b, 1, false, true))).toThrow(RangeError);
    expect(() => penaltyShootout(createMatchState(a, b, 1, false, true))).toThrow(RangeError);
  });

  it("penaltı serisi ilk 5 atışta fark kapanamaz hale gelince biter", () => {
    for (let seed = 0; seed < 400; seed++) {
      const { shootout } = simulateKnockoutMatch(a, b, seed);
      if (!shootout) continue;
      const kicks = shootout.kicks.length;
      if (kicks <= 10) expect(kicks).toBeGreaterThanOrEqual(6);
      else expect(kicks % 2).toBe(0);
    }
  });
});
