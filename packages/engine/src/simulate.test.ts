import { describe, expect, it } from "vitest";
import { DEFAULT_TEAM_INSTRUCTIONS, type Position } from "@futballion/shared";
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

  it("atak olayları takımın bakış açısıyla bölge taşır", () => {
    const { events } = simulateMatch(makeTeam("A", 70), makeTeam("B", 70), 7);
    const attacks = events.filter(({ type }) => type !== "yellow" && type !== "red" && type !== "injury");
    expect(attacks.length).toBeGreaterThan(0);
    for (const { zone, type } of attacks) {
      expect(zone?.band).toBeGreaterThanOrEqual(type === "goal" ? 5 : 3);
      expect(zone?.band).toBeLessThanOrEqual(5);
      expect(zone?.lane).toBeGreaterThanOrEqual(0);
      expect(zone?.lane).toBeLessThanOrEqual(4);
    }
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

  it("başlangıç kadrolarında gol ortalaması ve duran top payı hedef aralıktadır", () => {
    const home = makeTeam("A", 50);
    const away = makeTeam("B", 50);
    const sampleSize = 5000;
    const attempts = { corner: 0, free_kick: 0, penalty: 0 };
    const setPieceGoals = { corner: 0, free_kick: 0, penalty: 0 };
    let goals = 0;
    let missedPenalties = 0;
    for (let seed = 0; seed < sampleSize; seed++) {
      const result = simulateMatch(home, away, seed);
      goals += result.homeGoals + result.awayGoals;
      for (const [index, event] of result.events.entries()) {
        if (event.type === "corner" || event.type === "free_kick" || event.type === "penalty") {
          attempts[event.type]++;
        }
        if (event.type === "penalty_missed") missedPenalties++;
        const source = event.type === "goal" ? event.setPiece : undefined;
        if (source) {
          setPieceGoals[source]++;
          const restart = result.events[index - 1];
          expect(restart).toMatchObject({ type: source, teamId: event.teamId, minute: event.minute });
        }
      }
    }
    const average = goals / sampleSize;
    const setPieceShare = (setPieceGoals.corner + setPieceGoals.free_kick + setPieceGoals.penalty) / goals;
    const penaltyConversion = setPieceGoals.penalty / attempts.penalty;
    console.info("Maç başına gol / duran top payı / penaltı dönüşümü", average, setPieceShare, penaltyConversion);
    expect(average).toBeGreaterThanOrEqual(2.4);
    expect(average).toBeLessThanOrEqual(3);
    expect(setPieceShare).toBeGreaterThanOrEqual(0.2);
    expect(setPieceShare).toBeLessThanOrEqual(0.35);
    expect(attempts.penalty).toBeLessThan(sampleSize * 0.5);
    expect(penaltyConversion).toBeGreaterThanOrEqual(0.7);
    expect(penaltyConversion).toBeLessThanOrEqual(0.8);
    expect(setPieceGoals.penalty + missedPenalties).toBe(attempts.penalty);
    expect(setPieceGoals.corner).toBeGreaterThan(0);
    expect(setPieceGoals.free_kick).toBeGreaterThan(0);
  });
});

describe("kartlar ve sakatlıklar", () => {
  const sampleSize = process.env.FUTBALLION_LONG_BALANCE === "1" ? 5000 : 2500;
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
          expect(matchesOut).toBeLessThanOrEqual(type === "red" ? 2 : 3);
          if (playerId) removed.add(playerId);
        }
      }
    }
    expect(removals.red).toBeGreaterThan(0);
    expect(removals.injury).toBeGreaterThan(0);
    expect(home.lineup).toHaveLength(11);
    expect(away.lineup).toHaveLength(11);
  });

  it("direkt kırmızı 2 maç, ikinci sarıdan gelen kırmızı 1 maç ceza getirir", () => {
    const seen = { direct: 0, secondYellow: 0 };
    for (let seed = 0; seed < 2000; seed++) {
      const events = simulateMatch(home, away, seed).events;
      events.forEach((event, index) => {
        if (event.type !== "red") return;
        const previous = events[index - 1];
        const secondYellow = previous?.type === "yellow" && previous.playerId === event.playerId && previous.minute === event.minute;
        expect(event.matchesOut).toBe(secondYellow ? 1 : 2);
        seen[secondYellow ? "secondYellow" : "direct"]++;
      });
    }
    expect(seen.direct).toBeGreaterThan(0);
    expect(seen.secondYellow).toBeGreaterThan(0);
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
