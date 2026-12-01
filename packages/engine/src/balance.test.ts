import { FORMATIONS, FORMATION_SLOTS, STARTING_ATTRIBUTES, roleLine, type Formation } from "@futballion/shared";
import { expect, it } from "vitest";
import { createRng, simulateMatchWithTactics, type MatchSide } from "./index";

function side(formation: Formation, id: string, forwardsOnly = false): MatchSide {
  return {
    formation,
    team: {
      id, name: id,
      lineup: FORMATION_SLOTS[formation].map((slot, index) => {
        const role = forwardsOnly && index > 0 ? "ST" : slot.role;
        return { id: `${id}-${index}`, name: `Oyuncu ${index + 1}`, role, position: roleLine(role),
          rating: 50, attributes: STARTING_ATTRIBUTES };
      }),
    },
  };
}

function compare(first: MatchSide, second: MatchSide, matches: number, shuffle = false, seedOffset = 0) {
  let wins = 0;
  let losses = 0;
  let goals = 0;
  for (let index = 0; index < matches; index++) {
    const seed = seedOffset + index;
    const lineup = [...second.team.lineup];
    if (shuffle) {
      const rng = createRng(seed ^ 0x27d4eb2f);
      // İlk yer kaleciye ayrılır. Diğer oyuncular Fisher-Yates ile karıştırılır.
      for (let i = lineup.length - 1; i > 1; i--) {
        const j = 1 + Math.floor(rng() * i);
        [lineup[i], lineup[j]] = [lineup[j]!, lineup[i]!];
      }
    }
    const opponent = { ...second, team: { ...second.team, lineup } };
    const home = index % 2 === 0;
    const result = home ? simulateMatchWithTactics(first, opponent, seed)
      : simulateMatchWithTactics(opponent, first, seed);
    const difference = (result.homeGoals - result.awayGoals) * (home ? 1 : -1);
    wins += Number(difference > 0);
    losses += Number(difference < 0);
    goals += result.homeGoals + result.awayGoals;
  }
  return { wins, losses, goals };
}

it("Dizilişlerin genel galibiyet, ters eşleşme ve gol ortalaması hedefleri tutar", () => {
  const teams = FORMATIONS.map((formation, index) => side(formation, String(index)));
  const totals = teams.map(() => ({ wins: 0, losses: 0, worst: 0 }));
  const matches = process.env.FUTBALLION_LONG_BALANCE === "1" ? 800 : 400;
  let goals = 0;
  let games = 0;
  for (const [i, first] of teams.entries()) {
    for (const [j, second] of teams.entries()) {
      if (j <= i) continue;
      const { wins, losses, goals: pairGoals } = compare(first, second, matches, false, (i * teams.length + j) * matches);
      const a = totals[i]!;
      const b = totals[j]!;
      a.wins += wins;
      a.losses += losses;
      b.wins += losses;
      b.losses += wins;
      // Genel galibiyet ve ters eşleşme oranlarında beraberlikler hariç.
      a.worst = Math.max(a.worst, losses / (wins + losses));
      b.worst = Math.max(b.worst, wins / (wins + losses));
      goals += pairGoals;
      games += matches;
    }
  }
  console.info("Diziliş / galibiyet oranı / en yüksek mağlubiyet oranı",
    totals.map(({ wins, losses, worst }, i) => [FORMATIONS[i], wins / (wins + losses), worst]));
  console.info("Maç başına gol", goals / games);
  for (const [index, { wins, losses, worst }] of totals.entries()) {
    const formation = FORMATIONS[index];
    expect(wins / (wins + losses), formation).toBeGreaterThanOrEqual(0.4);
    expect(wins / (wins + losses), formation).toBeLessThanOrEqual(0.6);
    expect(worst, formation).toBeGreaterThan(0.55);
  }
  expect(goals / games).toBeGreaterThanOrEqual(2.3);
  expect(goals / games).toBeLessThanOrEqual(3);
}, 180_000);

it("Doğru yerleştirilmiş kadro rastgele yerleştirilen kadroyu maçların en az %70'inde yener", () => {
  const matches = 2000;
  const result = compare(side("4-4-2", "A"), side("4-4-2", "B"), matches, true);

  expect(result.wins / matches).toBeGreaterThanOrEqual(0.7);
});

it("On bir forvet ve bir kalecili kadro dengeli kadroya belirgin yenilir", () => {
  const balanced = side("4-4-2", "A");
  const forwards = side("4-4-2", "B", true);
  forwards.team.lineup.push({ id: "yedek", name: "Yedek", role: "ST", position: "FW", rating: 50 });
  const matches = 2000;
  expect(compare(balanced, forwards, matches).wins / matches).toBeGreaterThanOrEqual(0.7);
});
