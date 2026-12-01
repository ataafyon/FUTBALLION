import { simulateMatch } from "@futballion/engine";
import { positionsAt } from "@futballion/match-motion";
import { buildScript, DEMO_SCRIPT, metresBetween } from "@futballion/match-script";
import { expect, it } from "vitest";

const kickoffTeam = (side: "home" | "away") => ({
  id: side,
  name: DEMO_SCRIPT[side].name,
  lineup: DEMO_SCRIPT.players.filter((player) => player.side === side)
    .map(({ id, name, role }) => ({ id, name, position: role, rating: 50 })),
});

// Aynı kadrolar ve tohumlarla değişiklikten önce ölçülen oynatma süreleri.
it.each([
  [1, 469657], [2, 536584], [3, 652873], [4, 555077],
  [5, 521436], [6, 577895], [42, 480256], [158, 535532],
])("motor maçında santraları doğrular (tohum %i)", (seed, baseline) => {
  const result = simulateMatch(kickoffTeam("home"), kickoffTeam("away"), seed);
  const script = buildScript(result, DEMO_SCRIPT, DEMO_SCRIPT.players, seed);
  // Sakin dakika 2 sn kuralı süreden önce gelir (kullanıcı kararı); santra hazırlığı maçı en çok %15 uzatır.
  const setPieceMs = script.actions.reduce((sum, action) => sum + (action.setPiecePositions ? action.windupMs ?? 0 : 0), 0);
  expect(script.durationMs - setPieceMs).toBeLessThanOrEqual(baseline * 1.15);
  const active = new Set(DEMO_SCRIPT.players.map(({ id }) => id));
  let halfTime = 0;
  let count = 0;
  script.actions.forEach((action, index) => {
    if (action.kind === "red_card" || action.kind === "injury" || action.kind === "substitution") {
      if (action.actor) active.delete(action.actor);
      if (action.kind === "substitution" && action.target) active.add(action.target);
    }
    if (action.kind === "half_time") halfTime = action.t;
    if (action.kind !== "kickoff") return;
    count++;
    if (index > 0) {
      expect(script.actions[index - 1]).toMatchObject({ commentary: "", highlight: false, restart: expect.any(String) });
      const prep = script.actions[index - 1]!;
      if (prep.restart === "half_time") expect(action.t - halfTime).toBeCloseTo(8000);
      if (prep.restart === "goal") {
        let previous = positionsAt(script, prep.t - 100).players;
        for (let time = prep.t; time < action.t; time += 100) {
          const frame = positionsAt(script, time).players;
          for (const id of active) {
            const point = frame[id]!;
            // Sevinçten kalan koşu hızı, hazırlığın ilk yarım saniyesinde düşer.
            const maxStep = time >= prep.t + 600 ? 0.61 : 0.81;
            expect(metresBetween(previous[id]!, point), id).toBeLessThanOrEqual(maxStep);
          }
          previous = frame;
        }
      }
    }
    for (const time of [Math.max(0, action.t - 100), action.t, action.t + action.duration - 1]) {
      const { players } = positionsAt(script, time);
      for (const player of script.players) {
        if (!active.has(player.id)) continue;
        const point = players[player.id]!;
        const label = [action.minute, time - action.t, player.id].join("/");
        expect(player.side === "home" ? point.x : 105 - point.x, label).toBeLessThanOrEqual(53);
        expect(point.speed, label).toBeLessThanOrEqual(2);
        if (player.side !== action.side) expect(metresBetween(point, { x: 52.5, y: 34 }), label).toBeGreaterThanOrEqual(9.15);
        if (player.role === "GK") expect(metresBetween(point, { x: player.side === "home" ? 2 : 103, y: 34 }), label).toBeLessThan(0.5);
        if (player.id === action.actor || player.id === action.target)
          expect(metresBetween(point, { x: 52.5, y: 34 }), label).toBeLessThan(3);
      }
    }
  });
  expect(count).toBe(result.homeGoals + result.awayGoals + 2);
  expect(script.actions.at(-1)?.score).toEqual({ home: result.homeGoals, away: result.awayGoals });
  expect(script.actions.filter(({ kind }) => kind === "goal").map(({ minute, actor }) => [minute, actor]))
    .toEqual(result.events.filter(({ type }) => type === "goal").map(({ minute, playerId }) => [minute, playerId]));
});

it("oyuncular gol anonsunda santra dizilişine dönmeye başlar", () => {
  const seed = 42;
  const result = simulateMatch(kickoffTeam("home"), kickoffTeam("away"), seed);
  const script = buildScript(result, DEMO_SCRIPT, DEMO_SCRIPT.players, seed);
  const goalIndex = script.actions.findIndex(({ kind }) => kind === "goal");
  const [goal, returningBall, , prep, kickoff] = script.actions.slice(goalIndex, goalIndex + 5);
  expect(returningBall).toMatchObject({ restart: "goal", highlight: false, ball: { to: { x: 52.5, y: 34 } } });
  expect(prep.restart).toBe("goal");
  const before = positionsAt(script, goal.t).players;
  const after = positionsAt(script, prep.t).players;
  const formation = Object.entries(kickoff.kickoffPositions!);
  const distanceToFormation = (players: typeof before) => formation.reduce(
    (total, [id, point]) => total + metresBetween(players[id], point), 0,
  );
  expect(distanceToFormation(after)).toBeLessThan(distanceToFormation(before));
});
