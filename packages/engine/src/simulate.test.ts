import { describe, expect, it } from "vitest";
import type { Player, Position, Team } from "@futballion/shared";
import { simulateMatch } from "./simulate";

const FORMATION: Position[] = ["GK", "DF", "DF", "DF", "DF", "MF", "MF", "MF", "FW", "FW", "FW"];

function makeTeam(id: string, rating: number): Team {
  const lineup: Player[] = FORMATION.map((position, i) => ({
    id: `${id}-${i}`,
    name: `${id} Oyuncu ${i + 1}`,
    position,
    rating,
    age: 25,
  }));
  return { id, name: id, lineup };
}

describe("simulateMatch", () => {
  it("aynı seed ile her zaman aynı sonucu verir", () => {
    const home = makeTeam("A", 70);
    const away = makeTeam("B", 65);
    expect(simulateMatch(home, away, 42)).toEqual(simulateMatch(home, away, 42));
  });

  it("gol sayısı olaylardaki goller ile tutarlı", () => {
    const r = simulateMatch(makeTeam("A", 70), makeTeam("B", 70), 7);
    const goals = r.events.filter((e) => e.type === "goal");
    expect(goals.filter((e) => e.teamId === "A").length).toBe(r.homeGoals);
    expect(goals.filter((e) => e.teamId === "B").length).toBe(r.awayGoals);
  });

  it("güçlü takım çok maçta daha fazla kazanır", () => {
    const strong = makeTeam("S", 85);
    const weak = makeTeam("W", 50);
    let strongWins = 0;
    let weakWins = 0;
    for (let seed = 0; seed < 1000; seed++) {
      const r = simulateMatch(weak, strong, seed); // güçlü takım deplasmanda bile
      if (r.awayGoals > r.homeGoals) strongWins++;
      if (r.homeGoals > r.awayGoals) weakWins++;
    }
    expect(strongWins).toBeGreaterThan(weakWins * 3);
  });

  it("maç başına ortalama gol makul aralıkta (1.5–4.5)", () => {
    const a = makeTeam("A", 70);
    const b = makeTeam("B", 70);
    let total = 0;
    for (let seed = 0; seed < 1000; seed++) {
      const r = simulateMatch(a, b, seed);
      total += r.homeGoals + r.awayGoals;
    }
    const avg = total / 1000;
    expect(avg).toBeGreaterThan(1.5);
    expect(avg).toBeLessThan(4.5);
  });
});
