import { simulateMatchWithTactics, type MatchSide, type SimulationPlayer } from "@futballion/engine";
import { FORMATION_SLOTS, STARTING_ATTRIBUTES, recoverEnergy, roleLine, type PlayerAttributes } from "@futballion/shared";
import { applyTraining } from "@futballion/training";
import { expect, it } from "vitest";

const long = process.env.FUTBALLION_LONG_BALANCE === "1";
const seasons = long ? 40 : 8;
const formation = "4-4-2";
const groups = [[17, 18, 19, 20, 21], [22, 24, 26, 28, 29], [30, 31, 32, 33, 34],
  [17, 20, 22, 25, 26, 28, 30, 32, 34]];

type SeasonPlayer = SimulationPlayer & { age: number; condition: number; attributes: PlayerAttributes };

function squad(id: string, ages: number[]): SeasonPlayer[] {
  return [0, 1].flatMap((batch) => FORMATION_SLOTS[formation].map(({ role }, index) => ({
    id: `${id}-${batch}-${index}`, name: `Oyuncu ${batch * 11 + index + 1}`, position: roleLine(role), role,
    age: ages[(index + batch) % ages.length]!, rating: 50, condition: 100, attributes: STARTING_ATTRIBUTES,
  })));
}

function playSeason(agesA: number[], agesB: number[], seed: number, rotateA: boolean, rotateB: boolean) {
  let first = squad("ilk", agesA);
  let second = squad("ikinci", agesB);
  let wins = 0;
  let losses = 0;
  let goals = 0;
  for (let round = 0; round < 30; round++) {
    const side = (id: string, players: SimulationPlayer[], rotate: boolean): MatchSide => ({
      formation, team: { id, name: id, lineup: players.slice(rotate && round % 2 ? 11 : 0, rotate && round % 2 ? 22 : 11) },
    });
    const a = side("ilk", first, rotateA);
    const b = side("ikinci", second, rotateB);
    const atHome = (round + seed) % 2 === 0;
    const result = simulateMatchWithTactics(atHome ? a : b, atHome ? b : a, seed * 30 + round);
    const diff = (result.homeGoals - result.awayGoals) * (atHome ? 1 : -1);
    wins += Number(diff > 0);
    losses += Number(diff < 0);
    goals += result.homeGoals + result.awayGoals;

    const train = (players: SeasonPlayer[]) => players.map((player, index) => {
      const age = player.age;
      let condition = result.playerEnergy?.[player.id] ?? player.condition;
      let attributes = player.attributes;
      for (let day = 0; day < 2; day++) {
        condition = recoverEnergy(condition, 24, age);
        ({ condition, attributes } = applyTraining({ age, attributes, condition }, {
          focus: "physical", intensity: "medium", trainingGroundLevel: 1, minutesPlayed: 0,
          seed: seed * 10_000 + round * 100 + day * 22 + index, session: { duration: 90, second: false },
        }));
      }
      return { ...player, condition, attributes };
    });
    first = train(first);
    second = train(second);
  }
  return { wins, losses, goals };
}

it("eş yaş dağılımlı 50 puanlı kadrolar %50 ±3 dengededir", () => {
  let wins = 0;
  let losses = 0;
  for (let seed = 0; seed < (long ? 140 : 60); seed++) {
    const season = playSeason(groups[3]!, groups[3]!, seed, true, true);
    wins += season.wins;
    losses += season.losses;
  }
  expect(wins / (wins + losses)).toBeGreaterThanOrEqual(0.47);
  expect(wins / (wins + losses)).toBeLessThanOrEqual(0.53);
}, 60_000);

it("dört yaş stratejisi %42–58 aralığında ve maç başına 2,3–3 gol üretir", () => {
  const totals = groups.map(() => ({ wins: 0, losses: 0 }));
  let goals = 0;
  let games = 0;
  for (let a = 0; a < groups.length; a++) {
    for (let b = a + 1; b < groups.length; b++) {
      for (let seed = 0; seed < seasons; seed++) {
        const result = playSeason(groups[a]!, groups[b]!, seed + (a * groups.length + b) * seasons, true, true);
        totals[a]!.wins += result.wins;
        totals[a]!.losses += result.losses;
        totals[b]!.wins += result.losses;
        totals[b]!.losses += result.wins;
        goals += result.goals;
        games += 30;
      }
    }
  }

  console.info("Yaş grupları ve gol ortalaması", totals.map(({ wins, losses }) => wins / (wins + losses)), goals / games);
  for (const { wins, losses } of totals) {
    expect(wins / (wins + losses)).toBeGreaterThanOrEqual(0.42);
    expect(wins / (wins + losses)).toBeLessThanOrEqual(0.58);
  }
  expect(goals / games).toBeGreaterThanOrEqual(2.3);
  expect(goals / games).toBeLessThanOrEqual(3);
}, 60_000);

it("sabit ilk 11 rotasyon karşısında en çok %45 kazanır", () => {
  let wins = 0;
  let losses = 0;
  for (let seed = 0; seed < seasons; seed++) {
    const season = playSeason(groups[3]!, groups[3]!, seed, false, true);
    wins += season.wins;
    losses += season.losses;
  }
  console.info("Rotasyonsuz takımın galibiyet oranı", wins / (wins + losses));
  expect(wins / (wins + losses)).toBeLessThanOrEqual(0.45);
}, 60_000);
