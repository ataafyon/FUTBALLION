import { describe, expect, it } from "vitest";
import { DEFAULT_TEAM_INSTRUCTIONS, type Position } from "../../shared/src/index";
import { simulateMatch, simulateMatchWithTactics } from "./simulate";
import type { SimulationPlayer, SimulationTeam } from "./tactics";

const FORMATION: Position[] = ["GK", "DF", "DF", "DF", "DF", "MF", "MF", "MF", "FW", "FW", "FW"];

function makeTeam(id: string, rating: number, fitness: Pick<SimulationPlayer, "age" | "condition"> = {}): SimulationTeam {
  const lineup: SimulationPlayer[] = FORMATION.map((position, i) => ({
    id: `${id}-${i}`,
    name: `${id} Oyuncu ${i + 1}`,
    position,
    rating,
    ...fitness,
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

describe("kartlar ve sakatlıklar", () => {
  const sampleSize = 5000;
  const home = makeTeam("A", 70);
  const away = makeTeam("B", 70);

  it("olay ortalamaları hedeflerin ±%30 aralığında kalır", () => {
    const counts = { yellow: 0, red: 0, injury: 0 };
    for (let seed = 0; seed < sampleSize; seed++) {
      for (const { type } of simulateMatch(home, away, seed).events) {
        if (type === "yellow" || type === "red" || type === "injury") counts[type]++;
      }
    }
    console.info("Maç başına sarı / kırmızı / sakatlık", counts.yellow / sampleSize, counts.red / sampleSize, counts.injury / sampleSize);
    for (const [type, target] of [["yellow", 3], ["red", 0.15], ["injury", 0.3]] as const) {
      expect(counts[type] / sampleSize).toBeGreaterThanOrEqual(target * 0.7);
      expect(counts[type] / sampleSize).toBeLessThanOrEqual(target * 1.3);
    }
  });

  it("yüksek pres ve düşük kondisyon riski artırır, 30 yaş kart riskini azaltır", () => {
    function count(team: SimulationTeam, pressing: "medium" | "high" = "medium") {
      let cards = 0;
      let injuries = 0;
      for (let seed = 0; seed < sampleSize; seed++) {
        const result = simulateMatchWithTactics(
          { team, instructions: { ...DEFAULT_TEAM_INSTRUCTIONS, pressing } },
          { team: away },
          seed,
        );
        for (const event of result.events) {
          if (event.teamId !== team.id) continue;
          if (event.type === "yellow" || event.type === "red") cards++;
          if (event.type === "injury") injuries++;
        }
      }
      return { cards, injuries };
    }

    const baseline = count(makeTeam("A", 70, { age: 29, condition: 100 }));
    const high = count(home, "high");
    const tired = count(makeTeam("A", 70, { condition: 30 }));
    const experienced = count(makeTeam("A", 70, { age: 30 }));
    expect(high.cards).toBeGreaterThan(baseline.cards);
    expect(high.injuries).toBeGreaterThan(baseline.injuries);
    expect(tired.cards).toBeGreaterThan(baseline.cards);
    expect(tired.injuries).toBeGreaterThan(baseline.injuries);
    expect(experienced.cards).toBeLessThan(baseline.cards);
  });

  it("çıkan oyuncular aynı dakikadan itibaren gol atamaz ve tekrar olay yaşamaz", () => {
    const removals = { injury: 0, red: 0 };
    for (let seed = 0; seed < 500; seed++) {
      const removed = new Set<string>();
      for (const event of simulateMatch(home, away, seed).events) {
        const { playerId, type, matchesOut } = event;
        if (playerId) expect(removed.has(playerId)).toBe(false);
        if (type === "red" || type === "injury") {
          removals[type]++;
          expect(playerId).toBeDefined();
          expect(matchesOut).toBeGreaterThanOrEqual(1);
          expect(matchesOut).toBeLessThanOrEqual(type === "red" ? 1 : 3);
          if (playerId) removed.add(playerId);
        }
      }
    }
    expect(removals.red).toBeGreaterThan(0);
    expect(removals.injury).toBeGreaterThan(0);
    expect(home.lineup).toHaveLength(11);
    expect(away.lineup).toHaveLength(11);
  });

  it("aynı tohumla karşılaştırıldığında kırmızı karttan sonra takım daha az gol atar", () => {
    const experienced = makeTeam("A", 70, { age: 30 });
    let goalsWithRed = 0;
    let goalsWithoutRed = 0;
    const departures = (event: { type: string }) => event.type === "red" || event.type === "injury";

    for (let seed = 0; seed < sampleSize; seed++) {
      const result = simulateMatch(home, away, seed);
      const removed = result.events.filter(departures);
      const red = removed[0];
      if (removed.length !== 1 || red?.type !== "red" || red.teamId !== home.id || red.minute > 60) continue;

      const control = simulateMatch(experienced, away, seed);
      if (control.events.some(departures)) continue;
      const countGoals = (events: typeof result.events) =>
        events.filter((event) => event.teamId === home.id && event.type === "goal" && event.minute >= red.minute).length;
      goalsWithRed += countGoals(result.events);
      goalsWithoutRed += countGoals(control.events);
    }
    expect(goalsWithRed).toBeLessThan(goalsWithoutRed);
  });
});
