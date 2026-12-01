import { simulateMatch } from "@futballion/engine";
import { positionsAt } from "@futballion/match-motion";
import { actionAt, DEMO_SCRIPT, metresBetween } from "@futballion/match-script";
import { expect, it } from "vitest";
import { AWAY_TEAM, HOME_TEAM } from "../demo-match/sample-teams";
import { prepareMatchScript } from "./script";

it("sekiz gerçek maçta topun saha dışına çıkışını ve oyuna dönüşünü ölçer", () => {
  const teams = { home: DEMO_SCRIPT.home, away: DEMO_SCRIPT.away };
  const rows = [HOME_TEAM, AWAY_TEAM].flatMap((team) => team.lineup.map((player, i) => ({
    id: player.id, club_id: team.id, last_name: player.name, shirt_number: i + 1, position: player.position,
  })));
  for (let seed = 1; seed <= 8; seed++) {
    const result = simulateMatch(HOME_TEAM, AWAY_TEAM, seed);
    const { script } = prepareMatchScript(`m${seed}`, seed, result, teams, rows);
    const label = `seed ${seed}`;
    expect(script.actions.at(-1)?.score, label).toEqual({ home: result.homeGoals, away: result.awayGoals });
    expect(script.actions.filter(({ kind }) => kind === "goal").map(({ minute, actor }) => [minute, actor]), label)
      .toEqual(result.events.filter(({ type }) => type === "goal").map(({ minute, playerId }) => [minute, playerId]));

    for (const [index, action] of script.actions.entries()) {
      const next = script.actions[index + 1];
      if (action.kind === "miss" || action.kind === "penalty_missed") {
        expect(next?.kind, label).toBe("free_kick");
        expect(next?.side, label).not.toBe(action.side);
        expect(next?.ball?.from.x, label).toBe(next?.side === "home" ? 5.5 : 99.5);
      }
      if (action.kind === "save" && action.ball && (action.ball.to.x < 0 || action.ball.to.x > 105)) {
        expect(next?.kind, label).toBe("corner");
        expect(next?.side, label).not.toBe(action.side);
      }
      if (action.restart === "goal" && action.ball || action.setPiecePositions) {
        const before = positionsAt(script, action.t - 0.001).ball;
        const after = positionsAt(script, action.t).ball;
        expect(metresBetween(before, after), `${label}, ${action.id}`).toBeLessThan(0.001);
      }
    }

    const throws = script.actions.filter(({ kind, ball, setPiecePositions }) =>
      kind === "pass" && setPiecePositions && ball && (ball.from.y === 0 || ball.from.y === 68));
    expect(throws.length, label).toBeGreaterThan(0);
    for (const action of throws) {
      const release = positionsAt(script, action.t + (action.windupMs ?? 0)).ball;
      expect(Math.min(release.y, 68 - release.y), label).toBeCloseTo(0);
      expect(action.side, label).not.toBe(script.actions[script.actions.indexOf(action) - 1]?.side);
    }

    let outside = 0;
    const outsideByKind: Record<string, number> = {};
    let frames = 0;
    let previous = positionsAt(script, 0).ball;
    let jumps = 0;
    for (let ms = 100; ms <= script.durationMs; ms += 100) {
      const { ball } = positionsAt(script, ms);
      frames++;
      if (ball.x < 0 || ball.x > 105 || ball.y < 0 || ball.y > 68) {
        outside++;
        const kind = actionAt(script, ms)!.kind;
        outsideByKind[kind] = (outsideByKind[kind] ?? 0) + 1;
      }
      if (Math.hypot(previous.x - ball.x, previous.y - ball.y, previous.z - ball.z) > 4) jumps++;
      previous = ball;
    }
    expect.soft(jumps, label).toBe(0);
    expect.soft(outside / frames, `${label}, ${JSON.stringify(outsideByKind)}`).toBeLessThanOrEqual(0.02);
  }
}, 30_000);
