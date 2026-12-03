import { DEFAULT_TEAM_INSTRUCTIONS, FORMATION_SLOTS, type Position } from "@futballion/shared";
import { expect, it } from "vitest";
import { createMatchState, finishMatch, simulateHalf, simulateMatchWithTactics, simulateSegment, type MatchState } from "../simulate";
import type { SimulationEvent } from "../set-pieces";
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
    const [first, second] = seed < 200 ? [home, away]
      : seed < 450 ? [attacking, defending] : [shortLineup, emptyLineup];
    const result = simulateMatchWithTactics(first, second, seed);
    let state = createMatchState(first, second, seed);
    const events: SimulationEvent[] = [];
    for (let segment = 1; segment <= 6; segment++) {
      const part = simulateSegment(state, {}, {}, segment);
      events.push(...part.events);
      state = JSON.parse(JSON.stringify(part.nextState)) as MatchState;
    }
    expect(finishMatch(state, events)).toEqual(result);
    const firstHalf = simulateHalf(createMatchState(first, second, seed));
    const restored = JSON.parse(JSON.stringify(firstHalf.nextState)) as MatchState;
    const secondHalf = simulateHalf(restored);
    expect(finishMatch(secondHalf.nextState, [...firstHalf.events, ...secondHalf.events])).toEqual(result);
    const { playerMinutes: _minutes, substitutes: _bench, ...legacyResult } = result;
    return JSON.stringify(legacyResult, (_, value: unknown) => value === undefined ? { undefined: true } : value);
  });
  await expect(results.join("\n") + "\n").toMatchFileSnapshot("./match-results.jsonl");
});

it("devre arası talimatı ve değişikliği yalnız ikinci yarıyı etkiler", () => {
  const replacement = { ...home.team.lineup[1]!, id: "yedek" };
  const side = { ...home, team: { ...home.team, substitutes: [replacement] } };
  const first = simulateHalf(createMatchState(side, away, 42));
  const baseline = simulateHalf(first.nextState);
  const changed = simulateHalf(first.nextState, {
    instructions: attacking.instructions,
    substitutions: [{ outgoingId: home.team.lineup[1]!.id, incomingId: replacement.id }],
  });
  expect(first.events).toEqual(simulateMatchWithTactics(side, away, 42).events.filter(({ minute }) => minute <= 45));
  expect(changed.events).not.toEqual(baseline.events);
  expect(changed.events.every(({ minute }) => minute > 45)).toBe(true);
  expect(changed.events[0]).toMatchObject({ type: "substitution", minute: 46, replacementId: replacement.id });
  expect(changed.nextState.homeState.windows).not.toContain(46);
});

it("üçüncü parçadaki taktik değişikliği önceki olaylara dokunmaz", () => {
  function play(change: boolean) {
    let state = createMatchState(home, away, 42);
    return Array.from({ length: 6 }, (_, index) => {
      const part = simulateSegment(state, change && index === 2 ? { instructions: attacking.instructions } : {}, {}, index + 1);
      state = part.nextState;
      return part.events;
    });
  }
  const baseline = play(false);
  const changed = play(true);
  expect(changed.slice(0, 2)).toEqual(baseline.slice(0, 2));
  expect(changed.slice(2)).not.toEqual(baseline.slice(2));
  expect(changed[2]!.every(({ minute }) => minute >= 31 && minute <= 45)).toBe(true);
});

it("kullanılmış değişiklik pencerelerini devralır ve devre arası değişikliğini uygular", () => {
  const reserve = (index: number) => ({ ...home.team.lineup[index]!, id: `yedek-${index}` });
  const swap = (index: number) => ({ outgoingId: home.team.lineup[index]!.id, incomingId: reserve(index).id });
  const side: MatchSide = {
    team: {
      ...home.team,
      substitutes: [1, 2, 3, 4].map(reserve),
      substitutionPlan: [1, 2, 3].map((index) => ({ ...swap(index), condition: "minute", minute: index })),
    },
  };
  const baseline = simulateMatchWithTactics(side, away, 42);
  let state = createMatchState(side, away, 42);
  const events: SimulationEvent[] = [];
  for (let segment = 1; segment <= 6; segment++) {
    const substitutions = segment === 3 || segment === 4 ? [swap(4)] : [];
    const part = simulateSegment(state, { substitutions }, {}, segment);
    state = JSON.parse(JSON.stringify(part.nextState)) as MatchState;
    events.push(...part.events);
  }
  expect(events.filter(({ minute }) => minute <= 45)).toEqual(baseline.events.filter(({ minute }) => minute <= 45));
  expect(events).toContainEqual({
    type: "substitution", minute: 46, teamId: home.team.id,
    playerId: swap(4).outgoingId, replacementId: swap(4).incomingId,
  });
  expect(finishMatch(state, events).playerMinutes).toMatchObject({ [swap(4).outgoingId]: 45, [swap(4).incomingId]: 45 });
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

it("devre arası dizilişi değişiklikten sonra sahada kalan oyunculara uygular", () => {
  const replacement = { ...home.team.lineup[2]!, id: "yedek-dizilis" };
  const side = { ...home, team: { ...home.team, substitutes: [replacement] } };
  const state = simulateHalf(createMatchState(side, away, 42)).nextState;
  const sentOff = state.homeState.lineup[1]!;
  state.homeState.lineup = state.homeState.lineup.filter(({ id }) => id !== sentOff.id);
  const outgoing = state.homeState.lineup[1]!;
  const substitutions = [{ outgoingId: outgoing.id, incomingId: replacement.id }];
  expect(simulateHalf(state, { substitutions, formation: "4-4-2" }))
    .toEqual(simulateHalf(state, { substitutions }));

  function play() {
    return simulateHalf(state, { substitutions, formation: "3-5-2" }, {}, (formation, [keeper, ...outfield]) => {
      expect(formation).toBe("3-5-2");
      expect(outfield).toContain(replacement.id);
      expect(outfield).not.toContain(sentOff.id);
      expect(outfield).not.toContain(outgoing.id);
      return [keeper, ...outfield.reverse()];
    });
  }
  const changed = play();
  expect(play()).toEqual(changed);
  const lineup = changed.nextState.homeState.lineup;
  expect(lineup).toHaveLength(state.homeState.lineup.length);
  expect(lineup[0]?.id).toBe(state.homeState.lineup[0]?.id);
  expect(lineup.map(({ slotRole, zone }) => ({ role: slotRole, zone })))
    .toEqual(FORMATION_SLOTS["3-5-2"].slice(0, lineup.length));
});
