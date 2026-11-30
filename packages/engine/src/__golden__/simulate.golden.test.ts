import { DEFAULT_TEAM_INSTRUCTIONS, type Position } from "@futballion/shared";
import { expect, it } from "vitest";
import { simulateMatchWithTactics } from "../simulate";
import type { MatchSide } from "../tactics";

const positions: Position[] = ["GK", "DF", "DF", "DF", "DF", "MF", "MF", "MF", "FW", "FW", "FW"];

function makeSide(id: string, rating: number): MatchSide {
  return {
    team: {
      id,
      name: id,
      lineup: positions.map((position, index) => ({
        id: `${id}-${index}`,
        name: `Oyuncu ${index + 1}`,
        position,
        rating: rating + index * 1.3,
        age: 22 + index,
        condition: 100 - index * 8,
      })),
    },
  };
}

const home = makeSide("Kuzeyova", 55);
const away = makeSide("Aytepesi", 64);
const attacking: MatchSide = {
  team: home.team,
  formation: "3-4-3",
  instructions: { ...DEFAULT_TEAM_INSTRUCTIONS, style: "attacking", pressing: "high", tempo: "high", passing: "short" },
};
const defending: MatchSide = {
  team: away.team,
  formation: "5-3-2",
  instructions: { ...DEFAULT_TEAM_INSTRUCTIONS, style: "defensive", pressing: "low", defensiveLine: "low", passing: "long" },
};
const shortLineup: MatchSide = { team: { ...home.team, lineup: home.team.lineup.slice(0, 1) } };
const emptyLineup: MatchSide = { team: { ...away.team, lineup: [] } };

// Mevki uyumu, dizilişteki yere uzaklığa göre hesaplanır.
it("500 seed için maç sonuçlarını ve olay sırasını birebir korur", async () => {
  const results = Array.from({ length: 500 }, (_, seed) => {
    const result = seed < 200
      ? simulateMatchWithTactics(home, away, seed)
      : seed < 450
        ? simulateMatchWithTactics(attacking, defending, seed)
        : simulateMatchWithTactics(shortLineup, emptyLineup, seed);
    const { playerMinutes: _minutes, substitutes: _bench, ...legacyResult } = result;
    return JSON.stringify(legacyResult, (_, value: unknown) => value === undefined ? { undefined: true } : value);
  });
  await expect(results.join("\n") + "\n").toMatchFileSnapshot("./match-results.jsonl");
});

it("2000 maçın simülasyon süresini ölçer", () => {
  let goals = 0;
  for (let seed = 0; seed < 2000; seed++) simulateMatchWithTactics(attacking, defending, seed);

  const start = performance.now();
  for (let seed = 0; seed < 2000; seed++) {
    const result = simulateMatchWithTactics(attacking, defending, seed);
    goals += result.homeGoals + result.awayGoals;
  }
  console.info(`2000 maç: ${(performance.now() - start).toFixed(1)} ms`);
  expect(goals).toBeGreaterThan(0);
});
